import { createFileRoute } from "@tanstack/react-router";
import { SwarmDashboard } from "@/features/swarm/dashboard";
import { pageHead } from "@/features/swarm/domain";

export const Route = createFileRoute("/beacon")({
  head: () => pageHead("Beacon", "Live project registry, logical worker roster, mission queue, and append-only event stream."),
  component: () => <SwarmDashboard view="beacon" />,
});
