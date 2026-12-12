package kit

import (
	"context"
	"strings"
	"testing"
)

func TestCreatePRRejectsBadInput(t *testing.T) {
	ctx := context.Background()
	if _, err := CreatePR(ctx, PRArgs{Repo: t.TempDir(), Title: "x"}); err == nil {
		t.Fatal("a folder without .git must be refused")
	}
	dir := t.TempDir()
	if _, err := runIn(ctx, dir, "git", "init", "-q"); err != nil {
		t.Skip("git not available")
	}
	if _, err := CreatePR(ctx, PRArgs{Repo: dir, Title: "  "}); err == nil {
		t.Fatal("an empty title must be refused")
	}
	for _, a := range []PRArgs{{Head: "--receive-pack=x"}, {Base: "-x"}} {
		a.Repo, a.Title = dir, "x"
		if _, err := CreatePR(ctx, a); err == nil || !strings.Contains(err.Error(), "invalid branch name") {
			t.Fatalf("option-like branch %+v must be refused, got %v", a, err)
		}
	}
}

func TestBindPullRequestRoute(t *testing.T) {
	r := NewRouter()
	BindPullRequest(r)
	if _, err := r.CallJSON(context.Background(), "pr/create", `{"repo":"/nonexistent-dkit-test"}`); err == nil {
		t.Fatal("unknown repo must error")
	}
}
