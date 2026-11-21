"use client";

import dynamic from "next/dynamic";
import { createElement, useEffect, type ComponentType, type RefObject } from "react";
import { consumeViewFocusPending } from "./hall-lazy";

/**
 * Views that need the rule catalogue or the rules engine load on demand (spec 11.7 Hall budget).
 * No placeholder and no timer: the view renders as soon as its chunk arrives. When the chunk
 * arrives after a navigation, focus moves to the view heading once it mounts (spec 0.7).
 */
type ViewProps = { headingRef: RefObject<HTMLHeadingElement | null> };

function lazyView<P extends ViewProps>(load: () => Promise<ComponentType<P>>) {
  return dynamic<P>(
    async () => {
      const View = await load();
      function LazyView(props: P) {
        const { headingRef } = props;
        useEffect(() => {
          if (!consumeViewFocusPending()) return;
          const frame = window.requestAnimationFrame(() => headingRef.current?.focus());
          return () => window.cancelAnimationFrame(frame);
        }, [headingRef]);
        return createElement(View, props);
      }
      return LazyView;
    },
    { loading: () => null },
  );
}

export const DeclarationSlip = lazyView(() => import("./DeclarationSlip").then((m) => m.DeclarationSlip));
export const VerdictsView = lazyView(() => import("./VerdictsView").then((m) => m.VerdictsView));
export const StampAlbum = lazyView(() => import("./StampAlbum").then((m) => m.StampAlbum));
export const PackingListView = lazyView(() => import("./PackingListView").then((m) => m.PackingListView));
export const PostalRouteView = lazyView(() => import("./PostalRouteView").then((m) => m.PostalRouteView));
