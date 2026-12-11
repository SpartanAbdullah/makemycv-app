"use client";

import { createContext, useContext } from "react";

/**
 * What a builder step may ask of the shell around it (Step 1 experiment 1A,
 * 2026-12-11). Today one thing: open the CV preview on a screen too narrow to
 * show it beside the form. The shell keeps the form mounted while the preview
 * is up, so nothing typed is lost.
 *
 * Outside the builder (no provider) `openPreview` is undefined and the
 * Continue bar draws no Preview button.
 */
type BuilderView = { openPreview?: () => void };

export const BuilderViewContext = createContext<BuilderView>({});

export const useBuilderView = () => useContext(BuilderViewContext);
