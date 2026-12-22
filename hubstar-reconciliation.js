async function refundPreMaturityHubstarContribution(db,lead,providerEvent){
  if(!lead?.id)return {refunded:false,reason:"missing_lead"};
  const contribution=(await db.query(
    "SELECT id,amount_kes,business_fund_id,released_at,reversed_at FROM hubstar_pool_ledger WHERE entry_type='commission_contribution' AND provider_lead_id=$1 FOR UPDATE",
    [lead.id]
  )).rows[0];
  if(!contribution)return {refunded:false,reason:"no_contribution"};
  if(contribution.reversed_at)return {refunded:false,reason:"already_reversed"};
  if(contribution.released_at)return {refunded:false,reason:"already_matured"};
  const amount=Number(contribution.amount_kes||0);
  const fundId=contribution.business_fund_id||lead.funding_id;
  if(!Number.isSafeInteger(amount)||amount<=0||!fundId)throw Error("HUBSTAR contribution reversal cannot be reconciled: original amount or funding source is missing.");
  const fund=(await db.query(
    "UPDATE business_funds SET available_amount=available_amount+$1 WHERE id=$2 RETURNING id",
    [amount,fundId]
  )).rows[0];
  if(!fund)throw Error("HUBSTAR contribution reversal cannot find its original business fund.");
  await db.query(
    "INSERT INTO hubstar_pool_ledger(entry_type,amount_kes,provider_lead_id,business_fund_id,reversal_of_id,reference,details) VALUES('commission_contribution_reversal',$1,$2,$3,$4,$5,$6::jsonb)",
    [amount,lead.id,fundId,contribution.id,"hubstar-contribution-reversal:"+lead.id,JSON.stringify({originalContributionId:contribution.id,providerEvent:providerEvent||{},reconciledToBusinessFund:true})]
  );
  await db.query("UPDATE hubstar_pool_ledger SET reversed_at=now() WHERE id=$1 AND reversed_at IS NULL",[contribution.id]);
  return {refunded:true,amountKes:amount,businessFundId:fundId,contributionId:contribution.id};
}

async function releaseMatureHubstarContributions(db){
  const poolRow=(await db.query("SELECT balance_kes FROM hubstar_pool WHERE singleton=true FOR UPDATE")).rows[0];
  let balance=Number(poolRow?.balance_kes||0),released=0,amount=0;
  const rows=(await db.query("SELECT h.id,h.amount_kes FROM hubstar_pool_ledger h JOIN provider_leads l ON l.id=h.provider_lead_id WHERE h.entry_type='commission_contribution' AND h.released_at IS NULL AND h.reversed_at IS NULL AND l.status='paid' AND l.paid_at<=now()-interval '30 days' ORDER BY h.created_at FOR UPDATE OF h")).rows;
  for(const item of rows){
    const value=Number(item.amount_kes||0);
    if(value<=0)continue;
    await db.query("UPDATE hubstar_pool SET balance_kes=balance_kes+$1,updated_at=now() WHERE singleton=true",[value]);
    await db.query("UPDATE hubstar_pool_ledger SET released_at=now() WHERE id=$1 AND released_at IS NULL",[item.id]);
    balance+=value;amount+=value;released++;
  }
  return {released,amountKes:amount,balanceKes:balance};
}


async function reverseHubstarContribution(db,lead,providerEvent){
  if(!lead?.id)return {refunded:false,reason:"missing_lead"};
  const contribution=(await db.query(
    "SELECT id,amount_kes,business_fund_id,released_at,reversed_at FROM hubstar_pool_ledger WHERE entry_type='commission_contribution' AND provider_lead_id=$1 FOR UPDATE",
    [lead.id]
  )).rows[0];
  if(!contribution)return {refunded:false,reason:"no_contribution"};
  if(contribution.reversed_at)return {refunded:false,reason:"already_reversed"};
  const amount=Number(contribution.amount_kes||0);
  const fundId=contribution.business_fund_id||lead.funding_id;
  if(!Number.isSafeInteger(amount)||amount<=0||!fundId)throw Error("HUBSTAR contribution reversal cannot be reconciled: original amount or funding source is missing.");
  if(!contribution.released_at){
    return refundPreMaturityHubstarContribution(db,lead,providerEvent);
  }
  const poolRow=(await db.query("SELECT balance_kes FROM hubstar_pool WHERE singleton=true FOR UPDATE")).rows[0];
  const balance=Number(poolRow?.balance_kes||0);
  if(balance<amount)return {refunded:false,reason:"pool_spent",amountKes:amount,balanceKes:balance,businessFundId:fundId};
  const fund=(await db.query("UPDATE business_funds SET available_amount=available_amount+$1 WHERE id=$2 RETURNING id",[amount,fundId])).rows[0];
  if(!fund)throw Error("HUBSTAR contribution reversal cannot find its original business fund.");
  await db.query("UPDATE hubstar_pool SET balance_kes=balance_kes-$1,updated_at=now() WHERE singleton=true",[amount]);
  await db.query(
    "INSERT INTO hubstar_pool_ledger(entry_type,amount_kes,provider_lead_id,business_fund_id,reversal_of_id,reference,details) VALUES('commission_contribution_reversal',$1,$2,$3,$4,$5,$6::jsonb)",
    [amount,lead.id,fundId,contribution.id,"hubstar-contribution-reversal:"+lead.id,JSON.stringify({originalContributionId:contribution.id,providerEvent:providerEvent||{},reconciledFromMaturedPool:true})]
  );
  await db.query("UPDATE hubstar_pool_ledger SET reversed_at=now() WHERE id=$1 AND reversed_at IS NULL",[contribution.id]);
  return {refunded:true,amountKes:amount,businessFundId:fundId,contributionId:contribution.id,recoveredFrom:"hubstar_pool"};
}

module.exports={refundPreMaturityHubstarContribution,reverseHubstarContribution,releaseMatureHubstarContributions};
