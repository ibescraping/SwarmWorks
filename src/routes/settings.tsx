import {createFileRoute} from '@tanstack/react-router';
import {SwarmDashboard} from '@/features/swarm/dashboard';
import {pageHead} from '@/features/swarm/domain';
export const Route=createFileRoute('/settings')({head:()=>pageHead('Settings','Inspect control plane configuration, AI Gateway and platform connectivity.'),component:()=> <SwarmDashboard view="settings"/>});