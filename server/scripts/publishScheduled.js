const baseUrl = process.env.PUBLISHER_URL;
const secret = process.env.CRON_SECRET;

if (!baseUrl || !secret) {
  console.error(JSON.stringify({ event: "scheduled_publisher_config_missing" }));
  process.exit(1);
}

async function main() {
  const response = await fetch(new URL("/api/cron/publish-scheduled", baseUrl), {
    method: "POST",
    headers: { authorization: `Bearer ${secret}` }
  });
  if (!response.ok) {
    console.error(JSON.stringify({ event: "scheduled_publisher_failed", status: response.status }));
    process.exit(1);
  }
  const result = await response.json();
  console.log(JSON.stringify({ event: "scheduled_publisher_complete", published: result.published }));
}

main().catch(error => {
  console.error(JSON.stringify({ event: "scheduled_publisher_failed", code: error.name || "request_error" }));
  process.exit(1);
});
