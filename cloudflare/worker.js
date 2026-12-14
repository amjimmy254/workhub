export default {
  async scheduled(controller, env, ctx) {
    const response = await fetch(new URL("/api/internal/tasks/generate", env.WORKHUB_INTERNAL_URL), {
      method: "POST",
      headers: { "x-workhub-cron-secret": env.WORKHUB_CRON_SECRET, "content-type": "application/json" },
      body: JSON.stringify({ scheduledTime: controller.scheduledTime }),
    });
    if (!response.ok) throw new Error("WORKHUB task generation failed: " + response.status);
    console.log("WORKHUB hourly generation:", await response.text());
  },
};