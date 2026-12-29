const TITLE_ATTR = "title";

function hideTitles(root: ParentNode) {
  for (const element of root.querySelectorAll<HTMLElement>(`[${TITLE_ATTR}]`)) {
    const title = element.getAttribute(TITLE_ATTR);
    if (!title) continue;
    element.dataset.nativeTitle = title;
    element.removeAttribute(TITLE_ATTR);
  }
}

function restoreTitles(root: ParentNode) {
  for (const element of root.querySelectorAll<HTMLElement>("[data-native-title]")) {
    const title = element.dataset.nativeTitle;
    if (!title) continue;
    element.setAttribute(TITLE_ATTR, title);
    delete element.dataset.nativeTitle;
  }
}

export function installNativeTooltipDismiss(target: Document = document) {
  const onPointerDown = () => {
    hideTitles(target);
    const restore = () => {
      restoreTitles(target);
      target.removeEventListener("pointermove", restore);
      target.removeEventListener("pointerup", restore);
    };
    target.addEventListener("pointermove", restore, { once: true });
    target.addEventListener("pointerup", restore, { once: true });
  };
  target.addEventListener("pointerdown", onPointerDown, true);
  return () => {
    target.removeEventListener("pointerdown", onPointerDown, true);
    restoreTitles(target);
  };
}
