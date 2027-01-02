import { Globe, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

export const ProjectAuthFlowSection = ({
  redirectUris,
  setRedirectUris,
  allowedOrigins,
  setAllowedOrigins,
  fieldErrors,
  updateList,
  addToList,
  removeFromList,
  validateSingleField,
}) => (
  <section className="border border-border bg-card text-card-foreground rounded-xl shadow-xs overflow-hidden">
    <div className="px-6 py-3.5 border-b border-border flex items-center justify-between text-xs font-mono bg-muted/50">
      <span className="font-semibold text-foreground flex items-center gap-2">
        <Globe className="h-3.5 w-3.5 text-muted-foreground" />
        <span>REDIRECT URIS &amp; CORS ORIGINS</span>
      </span>
    </div>

    <div className="p-6 space-y-8">
      {/* OAuth Redirect URIs */}
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            OAuth Redirect URIs
          </h3>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Exact callback URLs accepted by{" "}
            <code className="font-mono text-[11px] text-foreground">
              /sdk/authorize
            </code>
            . Incoming{" "}
            <code className="font-mono text-[11px] text-foreground">
              redirect_uri
            </code>{" "}
            values must match an entry verbatim, including scheme and path.
          </p>
        </div>

        <div className="space-y-2.5">
          {redirectUris.map((uri, index) => {
            const errKey = `redirect:${index}`;
            return (
              <div key={index} className="space-y-1">
                <div className="flex gap-2">
                  <Input
                    id={`redirect-uri-${index}`}
                    aria-label={`OAuth Redirect URI ${index + 1}`}
                    type="url"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="https://app.example.com/callback"
                    value={uri}
                    onChange={(e) =>
                      updateList(
                        redirectUris,
                        setRedirectUris,
                        index,
                        e.target.value,
                        "redirect",
                      )
                    }
                    onBlur={(e) => validateSingleField(errKey, e.target.value)}
                    aria-invalid={Boolean(fieldErrors[errKey])}
                    className="font-mono text-xs bg-background/50"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove Redirect URI ${index + 1}`}
                    onClick={() =>
                      removeFromList(
                        redirectUris,
                        setRedirectUris,
                        index,
                        "redirect",
                      )
                    }
                    disabled={redirectUris.length === 1}
                    className="hover:bg-destructive/10 hover:text-destructive shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {fieldErrors[errKey] && (
                  <p className="text-[11px] text-destructive dark:text-rose-400">
                    {fieldErrors[errKey]}
                  </p>
                )}
              </div>
            );
          })}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => addToList(redirectUris, setRedirectUris)}
            className="gap-1.5 text-xs font-mono border-dashed cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Redirect URI
          </Button>
        </div>
      </div>

      <Separator />

      {/* Allowed Web Origins */}
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Allowed Web Origins (CORS)
          </h3>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Restricts browser calls to{" "}
            <code className="font-mono text-[11px] text-foreground">
              /sdk/*
            </code>{" "}
            endpoints. When empty, all origins are permitted; once at least one
            origin is configured, unlisted origins receive{" "}
            <code className="font-mono text-[11px] text-foreground">403</code>.
            Updates invalidate the CORS cache immediately.
          </p>
        </div>

        <div className="space-y-2.5">
          {allowedOrigins.map((origin, index) => {
            const errKey = `origin:${index}`;
            return (
              <div key={index} className="space-y-1">
                <div className="flex gap-2">
                  <Input
                    id={`allowed-origin-${index}`}
                    aria-label={`Allowed Web Origin ${index + 1}`}
                    type="url"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="https://app.example.com"
                    value={origin}
                    onChange={(e) =>
                      updateList(
                        allowedOrigins,
                        setAllowedOrigins,
                        index,
                        e.target.value,
                        "origin",
                      )
                    }
                    onBlur={(e) => validateSingleField(errKey, e.target.value)}
                    aria-invalid={Boolean(fieldErrors[errKey])}
                    className="font-mono text-xs bg-background/50"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove Origin ${index + 1}`}
                    onClick={() =>
                      removeFromList(
                        allowedOrigins,
                        setAllowedOrigins,
                        index,
                        "origin",
                      )
                    }
                    disabled={
                      allowedOrigins.length === 1 && allowedOrigins[0] === ""
                    }
                    className="hover:bg-destructive/10 hover:text-destructive shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {fieldErrors[errKey] && (
                  <p className="text-[11px] text-destructive dark:text-rose-400">
                    {fieldErrors[errKey]}
                  </p>
                )}
              </div>
            );
          })}

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addToList(allowedOrigins, setAllowedOrigins)}
              className="gap-1.5 text-xs font-mono border-dashed cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Origin
            </Button>
            <span className="text-[11px] font-mono text-muted-foreground">
              Format: scheme + host (+ port), no trailing slash
            </span>
          </div>
        </div>
      </div>
    </div>
  </section>
);
