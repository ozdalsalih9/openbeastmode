import os
import runpy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


class TrafficTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        module = Path(__file__).resolve().parents[1] / 'measure.py'
        with patch.dict(os.environ, STATE_DIRECTORY=tmp.name), \
             patch.object(Path, 'iterdir', return_value=[]), \
             patch.object(Path, 'read_text', return_value='TR\t+4101+02858\tEurope/Istanbul'):
            self.m = runpy.run_path(str(module))
        self.addCleanup(self.m['conn'].close)

    def test_sources(self):
        save = self.m['record']
        save([['view',1,1,1], ['src.Bing',1,1,1]])
        save([['view',0,0,0], ['src.Bing',0,0,0]])
        save([['view',0,0,0], ['src.Yandex',1,0,0]])
        save([['src.invalid',1,1,1]])
        for period in range(3):
            html = self.m['page'](period)
            self.assertIn('Trafik kaynakları', html)
            self.assertRegex(html, r'aria-label="Bing" value="1"[^>]*></progress><b>1</b><span>2</span>')
            self.assertIn('aria-label="Yandex" value="' + str(int(period==0)) + '"',html)
            self.assertNotIn('invalid',html)
            self.assertIn('Program oluşturan',html)

    def test_slow_and_fast_visits(self):
        guard = self.m['guard']
        h = {'X-Real-IP':'192.0.2.1','User-Agent':'Mozilla/5.0'}
        with patch('time.monotonic', return_value=10) as now:
            for i in range(17):
                self.assertEqual(guard.inspect(h, 'view'),'allow')
            self.assertEqual(guard.inspect(h, 'view'),'check')
            self.assertEqual(guard.inspect(h, 'event'),'check')
            self.assertEqual(guard.inspect(dict(h,**{'X-Real-IP':'192.0.2.2'}), 'view'),'allow')
            self.assertEqual(guard.inspect(dict(h,**{'User-Agent':'Mozilla/5.0 (compatible; bingbot/2.0)'}),'view'),'ignore')
            self.assertEqual(guard.verify(h,{'op':'question'})[0],200)
            now.return_value = 150
            self.assertEqual(guard.inspect(h,'view'),'allow')
        self.assertNotIn('192.0.2.1', str(list(self.m['conn'].execute('SELECT * FROM stats'))))

    def test_question_and_pass(self):
        guard=self.m['guard']
        h = {'X-Real-IP':'192.0.2.1','User-Agent':'Example browser'}
        with patch('time.monotonic', return_value=10) as now:
            for i in range(10):result=guard.inspect(h,'new')
            self.assertEqual(result,'check')
            _, question, _=guard.verify(h, {'op':'question'})
            answer={'op':'answer', 'answer':question['a']+question['b'], 'id':question['id']}
            self.assertEqual(guard.verify(h,{**answer,'answer':0})[0],403)
            self.assertEqual(guard.verify(h,answer)[0],403)
            _, question, _=guard.verify(h, {'op':'question'})
            answer.update(id=question['id'],answer=question['a']+question['b'])
            status,_,token=guard.verify(h,answer)
            self.assertEqual(status,200)
            self.assertEqual(guard.verify(h,answer)[0],403)
            granted=dict(h,**{'X-OBM-Pass':token})
            self.assertEqual(guard.inspect(granted,'view'),'allow')
            self.assertEqual(guard.inspect(dict(granted,**{'User-Agent':'Other'}),'view'),'check')
            now.return_value=1850
            for i in range(10):result=guard.inspect(granted,'new')
            self.assertEqual(result,'check')
            self.assertNotIn(token,self.m['page'](0))

    def test_empty(self):
        self.assertIn('henüz ziyaret kaydedilmedi',self.m['page'](0))

    def test_duplicate_rolls_back(self):
        with self.assertRaises(ValueError):
            self.m['record']([['src.Bing',1,1,1],['src.Bing',1,1,1]])
        self.assertEqual(self.m['conn'].execute('SELECT count(*) FROM stats').fetchone()[0],0)


if __name__ == '__main__':
    unittest.main()
