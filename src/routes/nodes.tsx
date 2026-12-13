import {createFileRoute} from '@tanstack/react-router';
import {SwarmDashboard} from '@/features/swarm/dashboard';
import {pageHead} from '@/features/swarm/domain';
export const Route=createFileRoute('/nodes')({head:()=>pageHead('Nodes','Register swarm agents and monitor node health and access.'),component:()=> <SwarmDashboard view="nodes"/>});