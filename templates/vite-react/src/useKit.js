import { useEffect, useRef } from "react";

// Mount a dkit builder (kit.combobox, kit.theme.button, kit.table, ...) into a React-owned <div>.
// `build` returns an element; it runs again when `deps` change. React never sees the children,
// so keep the host <div> childless in JSX.
export function useKit(build, deps = []) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    node.replaceChildren(build());
    return () => node.replaceChildren();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}
