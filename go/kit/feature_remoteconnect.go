package kit

import "context"

// RemoteInfo is the reply of "remote/info": the address a phone opens (URL "" = remote access is off, Note says why).
// CanRotate is set by BindRemote, never by the app.
type RemoteInfo struct {
	URL       string `json:"url"`
	Note      string `json:"note,omitempty"`
	CanRotate bool   `json:"canRotate"`
}

// Remote is what an app supplies for kit.remoteconnect. The URL normally carries the token, so the app builds it
// (see github.com/quansaritasa/dremote). Rotate may be nil when the app cannot replace its token.
type Remote struct {
	Info   func(ctx context.Context) (RemoteInfo, error)
	Rotate func(ctx context.Context) (RemoteInfo, error)
}

// BindRemote registers the routes kit.remoteconnect needs: "remote/info", and "remote/rotate" when rc.Rotate is set.
// Both reveal the token, so bind them only on a transport that already authenticates the page.
func BindRemote(r *Router, rc Remote) {
	if rc.Info == nil {
		panic("kit: BindRemote requires a non-nil Info function")
	}
	reply := func(fn func(context.Context) (RemoteInfo, error)) func(context.Context, struct{}) (any, error) {
		return func(ctx context.Context, _ struct{}) (any, error) {
			i, err := fn(ctx)
			i.CanRotate = rc.Rotate != nil
			return i, err
		}
	}
	Bind(r, "remote/info", reply(rc.Info))
	if rc.Rotate != nil {
		Bind(r, "remote/rotate", reply(rc.Rotate))
	}
}
