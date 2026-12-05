import { SettingsList } from "@/settings/list"
import { createAppearanceSettingsController } from "@/settings/general/controllers"
import { LookPicker } from "./look-picker"
import "@/settings/settings.css"

export default {
  title: "OpenCode/Settings/Look picker",
  id: "settings-look-picker",
  parameters: { layout: "fullscreen" },
}

export const Default = { render: () => <Preview /> }

function Preview() {
  const appearance = createAppearanceSettingsController()

  return (
    <div class="mx-auto w-full max-w-[720px] p-6">
      <SettingsList>
        <LookPicker appearance={appearance} />
      </SettingsList>
    </div>
  )
}
