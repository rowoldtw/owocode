// owo: shows or hides the bots rail, beside the top bar's terminal and side panel toggles.
import { useGT } from "gt-react";
import { BotIcon } from "lucide-react";

import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { Toggle } from "../../components/ui/toggle";
import { updateOwoSettings, useOwoSettings } from "../settings";

export function OwoBotsToggle() {
  const gt = useGT();
  const { botsShown } = useOwoSettings();
  return (
    <SharedTooltipTrigger
      render={<span className="flex shrink-0" />}
      label={gt("Toggle bots")}
      side="bottom"
    >
      <Toggle
        className="shrink-0 [-webkit-app-region:no-drag]"
        pressed={botsShown}
        onPressedChange={(pressed) => updateOwoSettings({ botsShown: pressed })}
        aria-label={gt("Toggle bots")}
        variant="ghost"
        size="sm"
      >
        <BotIcon className="size-4" />
      </Toggle>
    </SharedTooltipTrigger>
  );
}
