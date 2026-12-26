import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { ScrollView, View, Alert } from "react-native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Typography";
import { useTheme } from "@/theme/ThemeProvider";
import { z } from "zod";

const collection = z.array(
  z.object({ title: z.string().min(1).max(32), items: z.array(z.string()) }),
);
type Groups = z.infer<typeof collection>;
export function useShortlists(owner?: string) {
  const key = "cc.lists.v1:" + owner;
  const [data, setData] = useState<{
    key: string;
    groups: Groups;
    title: string;
  }>();
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const { colors } = useTheme();
  const groups = data?.key === key ? data.groups : [];
  const current = groups.find((g) => g.title === data?.title);
  useEffect(() => {
    let active = true;
    setEditing(false);
    setCreating(false);
    setName("");
    if (owner)
      void AsyncStorage.getItem(key)
        .then((raw) => {
          if (active)
            setData({
              key,
              groups: collection.parse(JSON.parse(raw || "[]")),
              title: "",
            });
        })
        .catch(() => {
          if (active) Alert.alert("Couldn’t open your lists");
        });
    return () => {
      active = false;
    };
  }, [key, owner]);
  async function save(next: Groups, title: string) {
    if (saving || data?.key !== key) return;
    setSaving(true);
    try {
      await AsyncStorage.setItem(key, JSON.stringify(next));
      setData((old) => (old?.key === key ? { key, groups: next, title } : old));
      setName("");
      if (creating) {
        setCreating(false);
        setEditing(true);
      }
    } catch {
      Alert.alert("List couldn’t be saved", "Try again in a moment.");
    } finally {
      setSaving(false);
    }
  }
  function toggle(slug: string) {
    if (!current) return;
    void save(
      groups.map((g) =>
        g !== current
          ? g
          : {
              ...g,
              items: g.items.includes(slug)
                ? g.items.filter((s) => s !== slug)
                : [...g.items, slug],
            },
      ),
      current.title,
    );
  }
  const header =
    owner && data?.key === key ? (
      <View style={{ gap: 8 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {["", ...groups.map((g) => g.title)].map((title) => (
            <Button
              key={title}
              label={title || "All saved"}
              disabled={saving}
              size="sm"
              variant={data.title === title ? "primary" : "outline"}
              onPress={() => {
                setEditing(false);
                setCreating(false);
                setData({ ...data, title });
              }}
            />
          ))}
          <Button
            size="sm"
            variant="outline"
            label={creating ? "Cancel" : "+ New list"}
            onPress={() => setCreating(!creating)}
          />
        </ScrollView>
        {creating ? (
          <>
            <Input
              label="List name"
              value={name}
              maxLength={32}
              onChangeText={setName}
              placeholder="Mum’s birthday"
            />
            <Button
              label="Create list"
              size="sm"
              disabled={
                saving ||
                !name.trim() ||
                groups.some(
                  (g) => g.title.toLowerCase() === name.trim().toLowerCase(),
                )
              }
              onPress={() =>
                void save(
                  [...groups, { title: name.trim(), items: [] }],
                  name.trim(),
                )
              }
            />
          </>
        ) : null}
        {current ? (
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <Text style={{ color: colors.muted, flex: 1, fontSize: 13 }}>
              {current.items.length} saved
            </Text>
            <Button
              size="sm"
              variant="outline"
              label={editing ? "Show list" : "Edit list"}
              onPress={() => setEditing(!editing)}
            />
            <Button
              size="sm"
              variant="outline"
              label="Delete list"
              disabled={saving}
              onPress={() =>
                Alert.alert(
                  "Delete this list?",
                  "All your saved cakes will stay in All saved.",
                  [
                    { text: "Cancel" },
                    {
                      text: "Delete",
                      style: "destructive",
                      onPress: () =>
                        void save(
                          groups.filter((g) => g !== current),
                          "",
                        ),
                    },
                  ],
                )
              }
            />
          </View>
        ) : null}
      </View>
    ) : null;
  return {
    header,
    show: (slug: string) => !current || editing || current.items.includes(slug),
    action: (slug: string) =>
      current && editing ? (
        <Button
          disabled={saving}
          label={
            current.items.includes(slug) ? "Remove from list" : "Add to list"
          }
          variant="outline"
          size="sm"
          onPress={() => toggle(slug)}
        />
      ) : null,
  };
}
