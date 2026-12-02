// owo: OwO's own options, shown at the end of Settings → Labs.
import { useGT } from "gt-react";

import { SettingsRow, SettingsSection } from "../components/settings/settingsLayout";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Switch } from "../components/ui/switch";
import { updateOwoSettings, useOwoSettings } from "./settings";

export function OwoSettingsSection() {
  const gt = useGT();
  const settings = useOwoSettings();
  return (
    <SettingsSection id="owo" title="OwO">
      <SettingsRow
        devicePreference
        title={gt("Rounded frame")}
        description={gt(
          "Curve the chat, side panel and terminal into the sidebar, top bars and each other, with soft depth. Off gives square edges and plain dividers.",
        )}
        control={
          <Switch
            checked={settings.roundedFrame}
            onCheckedChange={(checked) => updateOwoSettings({ roundedFrame: Boolean(checked) })}
            aria-label={gt("Rounded frame")}
          />
        }
      />
      <SettingsRow
        devicePreference
        title={gt("Window transparency")}
        description={gt(
          "Let the desktop show through the sidebar and pages as frosted glass (macOS). Off makes them solid.",
        )}
        control={
          <Switch
            checked={settings.windowTransparency}
            onCheckedChange={(checked) =>
              updateOwoSettings({ windowTransparency: Boolean(checked) })
            }
            aria-label={gt("Window transparency")}
          />
        }
      />
      <SettingsRow
        devicePreference
        title={gt("Layout")}
        description={gt(
          "Default keeps the top bar and panels beside the chat. Adaptive hides the top bar until you reach for it, and tucks the terminal, side panel and bots against the edges, peeking out until you hover them.",
        )}
        control={
          <Select
            value={settings.layout}
            onValueChange={(value) => {
              if (value === "default" || value === "adaptive") updateOwoSettings({ layout: value });
            }}
          >
            <SelectTrigger size="sm" className="w-full min-w-0" aria-label={gt("Layout")}>
              <SelectValue>
                {settings.layout === "adaptive" ? gt("Adaptive") : gt("Default")}
              </SelectValue>
            </SelectTrigger>
            <SelectPopup align="end" alignItemWithTrigger={false}>
              <SelectItem value="default">{gt("Default")}</SelectItem>
              <SelectItem value="adaptive">{gt("Adaptive")}</SelectItem>
            </SelectPopup>
          </Select>
        }
      />
      <SettingsRow
        devicePreference
        title={gt("Bots")}
        description={gt("Show a rail of bots along the chat's left edge.")}
        control={
          <Switch
            checked={settings.botsRail}
            onCheckedChange={(checked) => updateOwoSettings({ botsRail: Boolean(checked) })}
            aria-label={gt("Bots")}
          />
        }
      />
      <SettingsRow
        devicePreference
        title={gt("Compact message box")}
        description={gt(
          "Keep the message box to one row, with the model picker shown as just its icon.",
        )}
        control={
          <Switch
            checked={settings.compactComposer}
            onCheckedChange={(checked) => updateOwoSettings({ compactComposer: Boolean(checked) })}
            aria-label={gt("Compact message box")}
          />
        }
      />
    </SettingsSection>
  );
}
