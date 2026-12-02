// owo: with the compact message box the model picker shows only its icon, so hovering the icon
// names the model (the same text as the picker's own tooltip).
import type { ReactNode } from "react";

import { SharedTooltipTrigger } from "../components/ui/shared-tooltip";
import { useOwoSettings } from "./settings";

export function OwoCompactModelTooltip(props: {
  readonly label: string;
  readonly enabled: boolean;
  readonly children: ReactNode;
}) {
  const { compactComposer } = useOwoSettings();
  const active = props.enabled && compactComposer;
  return (
    <SharedTooltipTrigger
      render={
        <span
          data-chat-provider-model-picker-icon=""
          className={active ? "inline-flex shrink-0" : "contents"}
        />
      }
      label={props.label}
      disabled={!active}
    >
      {props.children}
    </SharedTooltipTrigger>
  );
}
