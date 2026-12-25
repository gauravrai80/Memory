import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PersonAvatar } from "@/components/person-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { IMAGE_TYPES } from "@/lib/archive";
import { makeAvatar, removeFiles, uploadWithProgress } from "@/lib/upload";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProfileDialog({ open, onOpenChange }: Props) {
  const { user, profile, isMember, refresh } = useAuth();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(profile?.name ?? "");
      setPhoto(null);
      setPhotoPreview(null);
    }
  }, [open, profile?.name]);

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  if (!user) return null;

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error("Please choose a JPG, PNG or WEBP photo.");
      return;
    }
    const avatar = await makeAvatar(file);
    if (!avatar) {
      toast.error("We couldn't read that photo.");
      return;
    }
    setPhoto(avatar);
    setPhotoPreview(URL.createObjectURL(avatar));
  };

  const save = async () => {
    const trimmed = name.trim();
    if (trimmed.length === 0 || trimmed.length > 60) {
      toast.error("Your name should be between 1 and 60 characters.");
      return;
    }
    setSaving(true);
    try {
      let avatarPath = profile?.avatarPath ?? null;
      if (photo) {
        const path = `${user.id}/avatar/${crypto.randomUUID()}.jpg`;
        await uploadWithProgress(path, photo, "image/jpeg", () => undefined);
        if (avatarPath) await removeFiles([avatarPath]);
        avatarPath = path;
      }
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: trimmed, avatar_path: avatarPath, updated_at: new Date().toISOString() })
        .eq("id", user.id);
      if (error) throw new Error("We couldn't save your profile.");
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ["contributors"] });
      await queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
      toast.success("Profile updated.");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We couldn't save your profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal">Your profile</DialogTitle>
          <DialogDescription>How you appear on Our People and next to your comments.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-4">
          <PersonAvatar
            name={name || "?"}
            url={photoPreview ?? profile?.avatarUrl ?? null}
            className="size-20 text-2xl"
          />
          {isMember ? (
            <div>
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label="Choose a profile photo"
                onChange={(event) => {
                  void pickPhoto(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                {profile?.avatarUrl || photoPreview ? "Change photo" : "Add a photo"}
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">Optional. Your initials work too.</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Join the archive with the invitation code to add a profile photo.
            </p>
          )}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="profile-name">Display name</Label>
          <Input
            id="profile-name"
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <DialogFooter>
          <Button type="button" onClick={() => void save()} disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
