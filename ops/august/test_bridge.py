"""Focused integration assertions with temporary fixture stores; never published."""
from pathlib import Path
import datetime as dt, sys, tempfile, unittest
from unittest.mock import patch
import bridge

runtime=Path(sys.argv.pop(1)).resolve()
svc=bridge.load_runtime(runtime)
Y=2027
CUT=svc.cut(Y)

class BridgeTests(unittest.TestCase):
    def setUp(self):
        self.storage=tempfile.TemporaryDirectory(prefix='august-simulation-only-')
        self.addCleanup(self.storage.cleanup)
        self.home=Path(self.storage.name)/'test-only'
    def fake_issue(self,year=Y,mode='EVIDENCE_ONLY'):
        # Fixture only; deliberately restricted to this disposable store.
        t=svc.cut(year)+dt.timedelta(minutes=7)
        return svc.seal_issue(self.home,year,mode,lambda:t,{},failure='FIXTURE_ONLY')
    def test_runtime_unqualified(self):
        self.assertFalse(svc.RELEASE);self.assertFalse(svc.ALLOWED)
        self.assertFalse(bridge.blank_feed()['qualified'])
    def test_time_boundary(self):
        self.assertEqual(svc.due(CUT-dt.timedelta(seconds=1)),'COLLECT')
        self.assertEqual(svc.due(CUT),'CLOSE')
        self.assertEqual(svc.due(CUT+dt.timedelta(seconds=1)),'CLOSE')
        self.assertEqual(svc.due(CUT+dt.timedelta(hours=12)),'WAIT')
    def test_tick_close_and_duplicate_is_idempotent(self):
        t=CUT+dt.timedelta(minutes=7)
        with patch.object(svc,'now',return_value=t):
            result=bridge.tick(svc,self.home)
            self.assertEqual((result['action'],result['status'],result['mm'],result['A3']),('CLOSE','WITHHELD',None,None))
            record=Path(result['record']);snapshot=Path(result['review_snapshot'])
            before=(record.read_bytes(),snapshot.read_bytes())
            again=bridge.tick(svc,self.home)
            self.assertEqual(again['action'],'ALREADY_SEALED')
            self.assertEqual(before,(record.read_bytes(),snapshot.read_bytes()))
            feed=svc.get(snapshot)
            self.assertEqual(len(feed['records']),1)
            self.assertEqual(feed['records'][0]['reasons'][0],'NO_PRE_CUTOFF_BATCH')
    def test_simulation_excluded(self):
        self.fake_issue(mode='SIMULATION')
        self.assertEqual(bridge.project(svc,self.home,CUT+dt.timedelta(minutes=10))['records'],[])
        with self.assertRaisesRegex(ValueError,'ISSUE_MISSING'):
            bridge.snapshot(svc,self.home,CUT+dt.timedelta(minutes=10),Y)
    def test_future_record_refused(self):
        self.fake_issue()
        with self.assertRaisesRegex(ValueError,'NON_REAL_OR_INVALID_ARCHIVE'):
            bridge.project(svc,self.home,CUT-dt.timedelta(seconds=1))
    def test_append_and_no_removed_record(self):
        r=self.fake_issue();t=CUT+dt.timedelta(minutes=10)
        first=bridge.snapshot(svc,self.home,t,Y);old=first.read_bytes()
        self.fake_issue(Y+1);t2=svc.cut(Y+1)+dt.timedelta(minutes=10)
        second=bridge.snapshot(svc,self.home,t2,Y+1)
        self.assertEqual(len(svc.get(second)['records']),2)
        self.assertEqual(old,first.read_bytes())
        r.unlink()
        with self.assertRaisesRegex(ValueError,'ARCHIVE_CONTINUITY_LOST'):
            bridge.snapshot(svc,self.home,t2,Y+1)
    def test_tamper_refused(self):
        r=self.fake_issue();r.chmod(0o600)
        z=svc.get(r);z['record']['mm']=123;r.write_bytes(svc.encode(z))
        with self.assertRaisesRegex(ValueError,'HASH_MISMATCH'):
            bridge.project(svc,self.home,CUT+dt.timedelta(minutes=10))
    def test_monitor_omission(self):
        with patch.object(svc,'now',return_value=CUT+dt.timedelta(hours=12)):
            self.assertEqual(bridge.monitor(svc,self.home)['status'],'ARCHIVE_MISSING')
            self.fake_issue()
            self.assertEqual(bridge.monitor(svc,self.home)['status'],'SEALED_WITHHELD')
    def test_external_store_path(self):
        with self.assertRaisesRegex(ValueError,'PRIVATE_PATH_REQUIRED'):
            bridge.outside(bridge.REPO/'private',bridge.REPO,runtime)
        with self.assertRaisesRegex(ValueError,'PRIVATE_PATH_REQUIRED'):
            bridge.outside(runtime/'private',bridge.REPO,runtime)
        self.assertEqual(bridge.outside(self.home,bridge.REPO,runtime),self.home.resolve())
    def test_disabled_publication(self):
        self.assertEqual(bridge.blank_feed()['records'],[])
        self.assertFalse(bridge.blank_feed()['qualified'])
        self.assertTrue(all(not m['qualified'] for m in bridge.blank_feed()['models']))

if __name__=='__main__':unittest.main(verbosity=2)
