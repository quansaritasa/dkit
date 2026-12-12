package kit

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

// PRArgs is the argument of "pr/create". Repo is any local git folder (the one kit.folderPicker returns), so one app can open PRs on many repos.
// Head defaults to the repo's current branch and Base to the repo's default branch.
type PRArgs struct {
	Repo  string `json:"repo"`
	Title string `json:"title"`
	Body  string `json:"body"`
	Base  string `json:"base"`
	Head  string `json:"head"`
	Draft bool   `json:"draft"`
}

// PRResult is the reply of "pr/create". Existing is set when the branch already had an open PR, which is returned instead of a duplicate.
type PRResult struct {
	URL      string `json:"url"`
	Existing bool   `json:"existing"`
}

// BindPullRequest registers "pr/create": push the branch, then open a GitHub PR with the gh CLI, or return the one already open for it.
// gh must be installed and logged in (gh auth login); its own message comes back as the error when it is not.
// The route pushes to the repo's remote as the user, so bind it only on a transport that already authenticates the page.
func BindPullRequest(r *Router) {
	Bind(r, "pr/create", func(ctx context.Context, a PRArgs) (any, error) { return CreatePR(ctx, a) })
}

// CreatePR runs the work behind "pr/create".
func CreatePR(ctx context.Context, a PRArgs) (PRResult, error) {
	dir := folderResolve(typedPath(a.Repo))
	if !exists(filepath.Join(dir, ".git")) {
		return PRResult{}, Errorf("not a git repo")
	}
	if strings.TrimSpace(a.Title) == "" {
		return PRResult{}, Errorf("title is required")
	}
	head, base := strings.TrimSpace(a.Head), strings.TrimSpace(a.Base)
	// head/base reach git and gh as positional args: a leading "-" would be read as an option, "a:b" as a refspec.
	for _, n := range []string{head, base} {
		if n == "" {
			continue
		}
		if _, err := runIn(ctx, dir, "git", "check-ref-format", "--branch", n); err != nil || strings.HasPrefix(n, "-") {
			return PRResult{}, Errorf("invalid branch name")
		}
	}
	if head == "" {
		out, err := runIn(ctx, dir, "git", "rev-parse", "--abbrev-ref", "HEAD")
		if err != nil || out == "HEAD" {
			return PRResult{}, Errorf("no branch checked out")
		}
		head = out
	}
	// pr list --state open: pr view would also return a merged or closed PR and block a new one on a reused branch.
	url, err := runIn(ctx, dir, "gh", "pr", "list", "--head", head, "--state", "open", "--json", "url", "--jq", ".[0].url")
	if err != nil { // gh missing or not logged in: report it before anything is pushed
		return PRResult{}, err
	}
	if url != "" && url != "null" {
		return PRResult{URL: url, Existing: true}, nil
	}
	if _, err := runIn(ctx, dir, "git", "push", "-u", "origin", "refs/heads/"+head); err != nil {
		return PRResult{}, err
	}
	args := []string{"pr", "create", "--head", head, "--title", a.Title, "--body", a.Body}
	if base != "" {
		args = append(args, "--base", base)
	}
	if a.Draft {
		args = append(args, "--draft")
	}
	out, err := runIn(ctx, dir, "gh", args...)
	if err != nil {
		return PRResult{}, err
	}
	if url = lastLine(out); !strings.HasPrefix(url, "https://") {
		return PRResult{}, Errorf("gh: no PR URL in output")
	}
	return PRResult{URL: url}, nil
}

// runIn runs name in dir with no shell and returns trimmed stdout; a failure carries stderr so the page can show why.
func runIn(ctx context.Context, dir, name string, args ...string) (string, error) {
	cmd := exec.CommandContext(ctx, name, args...)
	cmd.Dir = dir
	cmd.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0", "GH_PROMPT_DISABLED=1") // never wait on a prompt nobody can answer
	out, err := cmd.Output()
	if err != nil {
		msg := err.Error()
		if ee, ok := err.(*exec.ExitError); ok && len(ee.Stderr) > 0 {
			msg = strings.TrimSpace(string(ee.Stderr))
		}
		return "", Errorf("%s: %s", name, msg)
	}
	return strings.TrimSpace(string(out)), nil
}

func lastLine(s string) string {
	if i := strings.LastIndex(s, "\n"); i >= 0 {
		return strings.TrimSpace(s[i+1:])
	}
	return s
}
