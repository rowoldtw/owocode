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
    </SettingsSection>
  );
}
