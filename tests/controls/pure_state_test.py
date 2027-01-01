"""Pure control state (menu/state.js, accordion/state.js, delegated/slider.js, base clamp): runs under node, no page.

Run: cd tests && python3 -m unittest controls.pure_state_test
"""
import json
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / "web/js/controls"


def run(mod, body):
    code = f'import * as m from "{(ROOT / mod).as_uri()}"; console.log(JSON.stringify({body}));'
    for attempt in range(3):  # node start-up can stall or fail under a loaded full run; the pure code itself cannot flake
        try:
            out = subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, check=True, timeout=60)
            return json.loads(out.stdout)
        except (subprocess.TimeoutExpired, subprocess.CalledProcessError):
            if attempt == 2:
                raise


ROWS = '[{title:"T"},{label:"Apple"},{sep:true},{label:"Avocado",disabled:true},{label:"Berry"},{label:"Apricot"}]'


class MenuState(unittest.TestCase):
    def test_move_skips_and_wraps(self):
        self.assertEqual(run("menu/state.js", f"(()=>{{const r={ROWS}; return [m.moveNext(r,-1), m.moveNext(r,1), m.moveNext(r,5), m.movePrev(r,4), m.movePrev(r,1), m.movePrev(r,-1)];}})()"), [1, 4, 1, 1, 5, 5])

    def test_first_last(self):
        self.assertEqual(run("menu/state.js", f"(()=>{{const r={ROWS}; return [m.first(r), m.last(r), m.first([]), m.moveNext([{{sep:true}}],-1)];}})()"), [1, 5, -1, -1])

    def test_typeahead(self):
        self.assertEqual(run("menu/state.js", f"(()=>{{const r={ROWS}; return [m.typeahead(r,1,'a'), m.typeahead(r,5,'a'), m.typeahead(r,1,'B'), m.typeahead(r,1,'z')];}})()"), [5, 1, 4, -1])



class AccordionState(unittest.TestCase):
    def test_settle(self):
        T, F = True, False
        cases = "[m.settle([F,F,F],1,true,true), m.settle([T,T,F],2,true,true), m.settle([F,T,F],1,false,true,false), m.settle([T,T,F],0,false,false), m.settle([F,F,F],1,false,true,true), m.settle([T,F],1,true,false), m.settle([F,F,T],2,false,true,false), m.settle([T],0,false,true,false)]"
        self.assertEqual(run("accordion/state.js", cases.replace("T", "true").replace("F", "false")), [[F, T, F], [F, F, T], [F, F, T], [F, T, F], [F, F, F], [T, T], [T, F, F], [T]])

    def test_settle_past_32_panels(self):
        # a bitmask aliased panel 32 with panel 0; the array keeps them apart
        self.assertEqual(run("accordion/state.js", "(()=>{const o=Array(40).fill(false); o[0]=true; const r=m.settle(o,32,true,false); return [r[0], r[32], r.filter(Boolean).length];})()"), [True, True, 2])

    def test_open_close_toggle_collapse(self):
        r = run("accordion/state.js", "[m.open([false,true],0,true), m.close([true,false],0,true,false), m.close([true,false],0), m.toggle([false,true],0), m.toggle([true],0), m.collapseAll([true,true]), m.collapseAll([false,true,true],true,false), m.collapseAll([false,false],true,false)]")
        self.assertEqual(r, [[True, False], [False, True], [False, False], [True, True], [False], [False, False], [False, True, False], [False, False]])

    def test_select_highlighted(self):
        self.assertEqual(run("menu/state.js", f"(()=>{{const r={ROWS}; return [m.selectHighlighted(r,1), m.selectHighlighted(r,0), m.selectHighlighted(r,2), m.selectHighlighted(r,3), m.selectHighlighted(r,-1), m.selectHighlighted(r,9)];}})()"), [1, -1, -1, -1, -1, -1])


class SliderMath(unittest.TestCase):
    def test_clamp_ratio(self):
        self.assertEqual(run("../base/dom.js", "[m.clamp(5,0,3), m.clamp(-1,0,3), m.clamp(5,4,2)]"), [3, 0, 4])
        self.assertEqual(run("delegated/slider.js", "[m.ratio(25,0,100), m.ratio(5,5,5), m.ratio(150,0,100)]"), [0.25, 0, 1])

    def test_snap_has_no_float_noise(self):
        self.assertEqual(run("delegated/slider.js", "[m.snap(0.3,0,1,0.1), m.snap(0.35,0.05,1,0.1), m.snap(5e-7,0,1e-6,1e-7), m.stepBy(0.1,0,1,0.1,2)]"), [0.3, 0.35, 5e-7, 0.3])

    def test_snap_step_by(self):
        self.assertEqual(run("delegated/slider.js", "[m.snap(7,0,100,5), m.snap(8,0,100,5), m.snap(103,0,100,5), m.snap(3,2,10,4), m.snap(9,0,10,0), m.stepBy(10,0,100,5,2), m.stepBy(95,0,100,5,3), m.stepBy(2,0,100,5,-1)]"), [5, 10, 100, 2, 9, 20, 100, 0])


if __name__ == "__main__":
    unittest.main()
