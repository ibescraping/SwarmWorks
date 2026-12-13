import {createFileRoute} from '@tanstack/react-router';
import {SwarmDashboard} from '@/features/swarm/dashboard';
import {pageHead} from '@/features/swarm/domain';
export const Route=createFileRoute('/commands')({head:()=>pageHead('Command history','Inspect swarm command deliveries, execution status and shell output.'),component:()=> <SwarmDashboard view="commands"/>});