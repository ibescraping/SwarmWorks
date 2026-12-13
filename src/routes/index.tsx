import { createFileRoute } from '@tanstack/react-router';
import { SwarmDashboard } from '@/features/swarm/dashboard';
import { pageHead } from '@/features/swarm/domain';
export const Route = createFileRoute('/')({head:()=>pageHead('Overview','Monitor real swarm nodes, heartbeats, and command execution from your private control plane.'),component:()=> <SwarmDashboard/>});