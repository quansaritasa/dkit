"""Pure control state (menu/state.js, accordion.js, slider.js): runs under node, no page.

Run: cd tests && python3 -m unittest controls.pure_state_test
"""
import json
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / "web/js/controls"


def run(mod, body):
    code = f'import * as m from "{(ROOT / mod).as_uri()}"; console.log(JSON.stringify({body}));'
    out = subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


ROWS = '[{title:"T"},{label:"Apple"},{sep:true},{label:"Avocado",disabled:true},{label:"Berry"},{label:"Apricot"}]'


class MenuState(unittest.TestCase):
    def test_move_skips_and_wraps(self):
        self.assertEqual(run("menu/state.js", f"(()=>{{const r={ROWS}; return [m.moveNext(r,-1), m.moveNext(r,1), m.moveNext(r,5), m.movePrev(r,4), m.movePrev(r,1), m.movePrev(r,-1)];}})()"), [1, 4, 1, 1, 5, 5])

    def test_first_last(self):
        self.assertEqual(run("menu/state.js", f"(()=>{{const r={ROWS}; return [m.first(r), m.last(r), m.first([]), m.moveNext([{{sep:true}}],-1)];}})()"), [1, 5, -1, -1])

    def test_typeahead(self):
        self.assertEqual(run("menu/state.js", f"(()=>{{const r={ROWS}; return [m.typeahead(r,1,'a'), m.typeahead(r,5,'a'), m.typeahead(r,1,'B'), m.typeahead(r,1,'z')];}})()"), [5, 1, 4, -1])

    def test_select_highlighted(self):
        self.assertEqual(run("menu/state.js", f"(()=>{{const r={ROWS}; return [m.selectHighlighted(r,1).label, m.selectHighlighted(r,3), m.selectHighlighted(r,2), m.selectHighlighted(r,-1)];}})()"), ["Apple", None, None, None])


class AccordionState(unittest.TestCase):
    def test_open_close_toggle(self):
        self.assertEqual(run("accordion.js", "[m.open(0,2), m.open(1,0,true), m.open(5,3,true), m.close(7,1), m.toggle(0,1), m.toggle(2,1), m.isOpen(4,2), m.collapseAll(), m.count(7)]"), [4, 1, 8, 5, 2, 0, True, 0, 3])


class SliderMath(unittest.TestCase):
    def test_clamp_snap_ratio_step(self):
        self.assertEqual(run("slider.js", "[m.clamp(5,0,3), m.snap(7,0,100,5), m.snap(0.3,0,1,0.1), m.snap(12,10,20,0), m.ratio(25,0,100), m.ratio(5,5,5), m.stepBy(98,1,0,100,5), m.stepBy(50,-2,0,100,10)]"), [3, 5, 0.3, 12, 0.25, 0, 100, 30])


if __name__ == "__main__":
    unittest.main()

    def test_settle(self):
        self.assertEqual(run("accordion.js", "[m.settle(1,1,true,true), m.settle(1,0,false,true,false), m.settle(3,0,false,true,false), m.settle(1,0,false,true,true), m.settle(1,1,true,false)]"), [2, 1, 2, 0, 3])
