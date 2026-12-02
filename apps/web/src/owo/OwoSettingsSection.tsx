// owo: OwO's own options, shown at the end of Settings → Labs.
import { useGT } from "gt-react";

import { SettingsRow, SettingsSection } from "../components/settings/settingsLayout";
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
        title={gt("Auto-hide chat top bar")}
        description={gt(
          "Keep the chat's top bar out of the way until you move the pointer to the top of the chat.",
        )}
        control={
          <Switch
            checked={settings.autoHideChatHeader}
            onCheckedChange={(checked) =>
              updateOwoSettings({ autoHideChatHeader: Boolean(checked) })
            }
            aria-label={gt("Auto-hide chat top bar")}
          />
        }
      />
      <SettingsRow
        devicePreference
        title={gt("Auto-hide terminal and side panel")}
        description={gt(
          "Tuck the terminal and side panel against the window edge, over the chat, until you move the pointer onto them.",
        )}
        control={
          <Switch
            checked={settings.autoHidePanels}
            onCheckedChange={(checked) => updateOwoSettings({ autoHidePanels: Boolean(checked) })}
            aria-label={gt("Auto-hide terminal and side panel")}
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
