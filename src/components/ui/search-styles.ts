import { Platform, StyleSheet } from "react-native";

// Keep the visual controls small while reserving a full platform touch target.
export const searchHeight = Platform.OS === "android" ? 48 : 44;
export const searchStyles = StyleSheet.create({
  frame: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: searchHeight / 2,
  },
  field: {
    minHeight: searchHeight,
    minWidth: 0,
    paddingVertical: 0,
    paddingHorizontal: 0,
    fontSize: 14,
  },
});
