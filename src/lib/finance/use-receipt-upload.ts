import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// Upload a receipt file to the private "receipts" Cloud bucket for the
// signed-in user. Returns the stored object path (receiptPath) on success.
export function useReceiptUpload() {
  return useCallback(async (file: File): Promise<string> => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw new Error("Sign in required to upload receipts");
    const userId = data.user.id;

    const ext = file.name.split(".").pop() || "jpg";
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
    const { error } = await supabase.storage.from("receipts").upload(path, file, {
      contentType: file.type || "image/*",
      upsert: false,
    });
    if (error) throw error;
    return path;
  }, []);
}
