import {describe,expect,it} from 'vitest';
import {canDispatch,nodeStatus} from '@/features/swarm/domain';
const base={id:'7ad1b5d0-0b75-4af6-9c47-3fad97bb12e1',owner_id:'x',name:'a',platform:'AI Studio',region:'dev',last_seen:null,hostname:null,cpu_percent:null,memory_percent:null,revoked:false,created_at:''};
describe('swarm rules',()=>{
 it('marks nodes offline after 45 seconds without heartbeat',()=>{expect(nodeStatus({...base,last_seen:new Date(0).toISOString()},45000)).toBe('offline');expect(nodeStatus({...base,last_seen:new Date(0).toISOString()},44999)).toBe('online');});
 it('does not dispatch to revoked nodes',()=>{expect(canDispatch([{...base,revoked:true}],[base.id])).toBe(false);});
});