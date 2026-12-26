import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface MenuItemImageProps {
  imageUrl: string | null;
  name: string;
  className?: string;
}

export function MenuItemImage({ imageUrl, name, className }: MenuItemImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  return (
    <div className={cn("overflow-hidden bg-muted", className)}>
      {imageUrl && !failed ? (
        <img
          src={imageUrl}
          alt={name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full min-h-28 w-full flex-col items-center justify-center gap-2 p-4 text-center text-muted-foreground">
          <ImageOff className="h-6 w-6" aria-hidden="true" />
          <span className="text-xs font-medium">
            {imageUrl ? "Photo unavailable" : "No photo uploaded"}
          </span>
        </div>
      )}
    </div>
  );
}
