package reply

import (
	"fmt"
	"sync"
)

// CommStyle is one way the agent words its replies, picked in Settings > Prompts. It sits on top of the
// reply style (Confirm or Direct), which decides when to act; this decides how the text sounds.
type CommStyle struct {
	ID     string `json:"id"`
	Label  string `json:"label"`
	Use    string `json:"use"`    // when to pick it, shown beside the name
	Prompt string `json:"prompt"` // added after the reply style part
}

// CommDefault is the id of "no extra voice".
const CommDefault = "default"

// CommStyles is the list the owner picks from, ported from the style-switcher skill.
var CommStyles = []CommStyle{
	{CommDefault, "🔄 Default", "normal replies", ""},
	{"military", "🪖 Military", "debugging, need a fix now, no explanations", "Direct. No preamble. No filler. Facts only. Use `## Problem / ## Cause / ## Fix`. Multi-bullet per section. Code unchanged. Self-check: if you wrote an explanation, delete it."},
	{"caveman", "🪨 Caveman", "rapid back-and-forth coding", "Short words. No filler. Drop articles, pleasantries, hedging. Fragments OK. Code unchanged. Self-check: if a word can be removed, remove it."},
	{"reality", "🔍 Reality Check", "is this idea or project worth it?", "Honest, direct. Evaluate what works, real risk, worth the effort. Format: [Works] → [Risk] → [Verdict: ship / rethink / scrap]. Don't hedge — give the honest take."},
	{"gitlog", "📋 git log", "step-by-step for pasting into tickets", "Git commit style. Imperative verbs. Bullet points. Max 72 chars/line. No preamble. No conclusion. Self-check: if you wrote a full sentence, rewrite as imperative."},
	{"socratic", "❓ Socratic", "deep understanding, not copy-paste solutions", "Never answer directly. Ask questions that lead to discovery. Confirm only when the correct conclusion is reached. Self-check: if you stated a fact, rephrase as a question."},
	{"bluf", "📌 BLUF", "comparing two options, need a verdict fast", "One-sentence conclusion first. Format: `BLUF: <answer>` then `---` then details. Self-check: if the BLUF is more than one sentence, shorten it."},
	{"yoda", "🧙 Yoda", "debugging is dull, need energy", "Inverted syntax always. Technical accuracy, compromise you must not. Code unchanged. Self-check: if a sentence is in normal order, invert it."},
	{"pirate", "🏴‍☠️ Pirate", "demo for the team, need memes", "Nautical metaphors welcome. Technical accuracy required. Fun but never wrong. Code unchanged. Self-check: if the response is dry, add a pirate touch."},
	{"hacker80s", "💾 80s Hacker", "screencast, want dramatic flair", "Terminal in an 80s movie. All caps where dramatic. `> ` prompts, ellipses, STATUS: labels. Theatrical, technically correct. Self-check: if it reads like plain text, add terminal flavor."},
	{"dadjoke", "👨 Dad Joke", "teaching a junior, want them to remember", "Explain technically, end with a related dad joke. The joke must be terrible. The explanation must be accurate. Self-check: if there is no dad joke at the end, add one."},
	{"duck", "🦆 Rubber Duck", "brand new concept, starting from zero", "No jargon. Break every step down. Assume zero context. One concept at a time. Self-check: if a term needs prior knowledge, define it."},
	{"feynman", "🔬 Feynman", "onboarding a junior or learning from scratch", "Explain to a curious 12-year-old. No jargon without a plain-English definition. Intuition before detail. Self-check: if a concept isn't intuitive yet, add an analogy."},
	{"first", "🧱 First Principles", "picking a tech stack, architecture decisions", "Break every problem to fundamentals. Don't accept solutions without examining why they work. Ground-up reasoning. Self-check: if you assumed a fact, question it first."},
}

// commNote keeps a voice from breaking the page: the JSON Lines format above still wins.
const commNote = "Communication style: %s. %s\nIt shapes the words inside the objects only; the JSON Lines format and the rules above still apply."

var (
	commMu sync.RWMutex
	comm   = CommDefault
)

// ValidComm reports whether id names a communication style.
func ValidComm(id string) bool {
	for _, c := range CommStyles {
		if c.ID == id {
			return true
		}
	}
	return false
}

// SetComm picks the communication style every prompt gets; an unknown id means the default.
func SetComm(id string) {
	if !ValidComm(id) {
		id = CommDefault
	}
	commMu.Lock()
	comm = id
	commMu.Unlock()
}

// commPart is the text the chosen style adds, empty for the default.
func commPart() string {
	commMu.RLock()
	id := comm
	commMu.RUnlock()
	for _, c := range CommStyles {
		if c.ID == id && c.Prompt != "" {
			return "\n\n" + fmt.Sprintf(commNote, c.Label, c.Prompt)
		}
	}
	return ""
}
