import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { detectMobilePlatform, useAppLinks } from "@/lib/appLinks";

type InvitePreview = {
  business_name: string | null;
  inviter_name: string | null;
  role: "partner" | "manager";
};

const apiBase = () => (import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "/api") as string;

async function fetchInvite(code: string): Promise<InvitePreview | null> {
  const res = await fetch(`${apiBase()}/v1/invites/${encodeURIComponent(code)}`);
  const json = await res.json();
  return json?.success ? (json.data as InvitePreview) : null;
}

/** Passes the code through the Play Store, so the freshly installed app can read it. */
function withReferrer(storeUrl: string, code: string) {
  const url = new URL(storeUrl);
  url.searchParams.set("referrer", `invite=${code}`);
  return url.toString();
}

/** Where an invite link lands when the app is not installed (or did not take the link). */
const Invite = () => {
  const code = (useParams().code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  const { links } = useAppLinks();
  const platform = detectMobilePlatform();
  const invite = useQuery({
    queryKey: ["public", "invite", code],
    queryFn: () => fetchInvite(code),
    retry: 1,
  });

  const androidUrl = links.androidUrl ? withReferrer(links.androidUrl, code) : null;
  const storeUrl = platform === "ios" ? links.iosUrl : androidUrl;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm space-y-5 text-center">
        {invite.data === null ? (
          <h1 className="font-display text-2xl font-bold">This invite is no longer valid</h1>
        ) : (
          <>
            <h1 className="font-display text-2xl font-bold">
              Join {invite.data?.business_name ?? "the team"} on KatMitra
            </h1>
            {invite.data?.inviter_name ? (
              <p className="text-muted-foreground">
                {invite.data.inviter_name} invited you as{" "}
                {invite.data.role === "manager" ? "Manager" : "Partner"}.
              </p>
            ) : null}
            <div className="rounded-2xl border p-5">
              <p className="text-sm text-muted-foreground">Your invite code</p>
              <p className="text-3xl font-bold tracking-[0.3em]">{code}</p>
            </div>
            {storeUrl ? (
              <Button asChild size="lg" className="w-full">
                <a href={storeUrl}>Get the app</a>
              </Button>
            ) : (
              <p className="text-muted-foreground">
                The KatMitra app is not yet available for this device.
              </p>
            )}
            <Button asChild size="lg" variant="outline" className="w-full">
              <a href={`katmitra://invite/${code}`}>I already have the app</a>
            </Button>
            <p className="text-sm text-muted-foreground">
              If the app asks for a code, type the one above.
            </p>
          </>
        )}
      </div>
    </main>
  );
};

export default Invite;
