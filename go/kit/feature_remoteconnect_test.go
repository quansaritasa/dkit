package kit

import (
	"context"
	"encoding/json"
	"testing"
)

func TestBindRemote(t *testing.T) {
	r := NewRouter()
	n := 0
	BindRemote(r, Remote{
		Info: func(context.Context) (RemoteInfo, error) { return RemoteInfo{URL: "http://100.64.0.1:1/#token=a"}, nil },
		Rotate: func(context.Context) (RemoteInfo, error) {
			n++
			return RemoteInfo{URL: "http://100.64.0.1:1/#token=b"}, nil
		},
	})
	out, err := r.CallJSON(context.Background(), "remote/info", "null")
	var got RemoteInfo
	if err != nil || json.Unmarshal([]byte(out), &got) != nil || got.URL == "" || !got.CanRotate {
		t.Fatalf("info %q %v", out, err)
	}
	out, _ = r.CallJSON(context.Background(), "remote/rotate", "{}")
	if json.Unmarshal([]byte(out), &got) != nil || got.URL != "http://100.64.0.1:1/#token=b" || n != 1 {
		t.Fatalf("rotate %q n=%d", out, n)
	}
}

func TestBindRemoteWithoutRotate(t *testing.T) {
	r := NewRouter()
	BindRemote(r, Remote{Info: func(context.Context) (RemoteInfo, error) { return RemoteInfo{Note: "off"}, nil }})
	out, _ := r.CallJSON(context.Background(), "remote/info", "")
	var got RemoteInfo
	if json.Unmarshal([]byte(out), &got) != nil || got.CanRotate || got.Note != "off" {
		t.Fatalf("info %q", out)
	}
	if _, err := r.CallJSON(context.Background(), "remote/rotate", ""); err == nil {
		t.Fatal("rotate must not exist without Rotate")
	}
}
