import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { Theme, defineTheme } from "@astryxdesign/core/theme";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Stack } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Sun, Moon, Monitor } from "lucide-react";
import { themes, defaultThemeSlug } from "./astryx-themes";
import { storage } from "./storage";

const brand = defineTheme({
  name: "samebrain",
  extends: themes[defaultThemeSlug],
  tokens: {
    "--color-background-body": ["#fff9ed", "#171521"],
    "--color-background-surface": ["#fffefa", "#252231"],
    "--color-background-card": ["#fffefa", "#252231"],
    "--color-background-muted": ["#f2ebe0", "#343044"],
    "--color-text-primary": ["#211d21", "#fff9ed"],
    "--color-text-secondary": ["#554f53", "#d2cbde"],
    "--color-accent": ["#653fa8", "#c6a5ff"],
    "--color-on-accent": ["#ffffff", "#21172e"],
    "--color-border-control": ["#8c8190", "#aba1ba"],
    "--color-border-emphasized": ["#211d21", "#756c89"],
    "--color-border": ["#dbd5ca", "#504859"],
    "--radius-element": "0.85rem",
    "--radius-container": "1.5rem",
  },
});
const AppearanceContext = createContext(null);
const system = window.matchMedia("(prefers-color-scheme: dark)");
const key = "sb.appearance";
const read = () =>
  ["light", "dark", "system"].includes(storage.getItem(key))
    ? storage.getItem(key)
    : "system";
export function Appearance({ children }) {
  const [preference, set] = useState(read);
  const [osDark, update] = useState(system.matches);
  const mode =
    preference === "system" ? (osDark ? "dark" : "light") : preference;
  useEffect(() => {
    const sync = (e) => update(e.matches);
    const changed = (e) => {
      if (e.key === key) set(read());
    };
    system.addEventListener("change", sync);
    window.addEventListener("storage", changed);
    return () => {
      system.removeEventListener("change", sync);
      window.removeEventListener("storage", changed);
    };
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = mode;
    document.documentElement.style.colorScheme = mode;
    document.querySelector('meta[name="theme-color"]').content =
      getComputedStyle(document.querySelector("header,main"))
        .getPropertyValue("--color-background-body")
        .trim();
  }, [mode]);
  function change(v) {
    storage.setItem(key, v);
    set(v);
  }
  return (
    <AppearanceContext.Provider value={{ mode, preference, change }}>
      <Theme theme={brand} mode={mode}>
        <section className="appSurface">{children}</section>
      </Theme>
    </AppearanceContext.Provider>
  );
}
export function Toggle() {
  const { mode, change } = useContext(AppearanceContext);
  const dark = mode === "dark";
  const target = dark ? "light" : "dark";
  return (
    <IconButton
      size="lg"
      variant="secondary"
      label={"Switch to " + target + " mode"}
      icon={dark ? <Sun size={20} /> : <Moon size={20} />}
      onClick={() => change(target)}
    />
  );
}
export function ModePicker() {
  const { preference, change } = useContext(AppearanceContext);
  return (
    <Stack gap={2} paddingBlockStart={5}>
      <Text type="label" weight="semibold">
        Appearance
      </Text>
      <SegmentedControl
        layout="fill"
        label="Appearance"
        value={preference}
        onChange={change}
      >
        <SegmentedControlItem
          label="Light"
          value="light"
          icon={<Sun size={16} />}
        />
        <SegmentedControlItem
          label="Dark"
          value="dark"
          icon={<Moon size={16} />}
        />
        <SegmentedControlItem
          label="System"
          value="system"
          icon={<Monitor size={16} />}
        />
      </SegmentedControl>
    </Stack>
  );
}
