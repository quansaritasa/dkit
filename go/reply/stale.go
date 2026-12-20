package reply

// MarkStale flags every plan in blocks that still has a step not done. The page calls such a plan
// "out of date" once a later reply exists, because only the newest reply can update it and a reply
// that forgot to resend it would otherwise leave a step looking live forever.
func MarkStale(blocks []Block) {
	for i, b := range blocks {
		if b.T != "plan" {
			continue
		}
		for _, s := range b.Steps {
			if s.Status != "done" {
				blocks[i].Stale = true
				break
			}
		}
	}
}
