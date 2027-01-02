import { format } from "date-fns";
import { Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const DashboardUsersTab = ({
  filteredUsers,
  searchTerm,
  setSearchTerm,
}) => (
  <Card className="bg-card border border-border rounded-lg overflow-hidden shadow-2xs">
    <CardHeader className="p-5 border-b border-border">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Users className="h-4 w-4 text-foreground" />
            <CardTitle className="text-base font-bold text-foreground">
              User Directory
            </CardTitle>
          </div>
          <CardDescription className="text-xs text-muted-foreground">
            Search and inspect authenticated accounts across all projects
          </CardDescription>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search username, email, project..."
            className="pl-9 h-9 text-xs bg-background border-input text-foreground placeholder:text-muted-foreground focus:border-ring transition-colors"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>
    </CardHeader>

    <CardContent className="p-0">
      {filteredUsers.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-muted/50 border-b border-border font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="py-3 px-5 font-semibold">User</th>
                <th className="py-3 px-5 font-semibold">Email</th>
                <th className="py-3 px-5 font-semibold">Project</th>
                <th className="py-3 px-5 font-semibold">Status</th>
                <th className="py-3 px-5 text-right font-semibold">
                  Registered
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {filteredUsers.map((u) => (
                <tr key={u._id} className="hover:bg-muted/40 transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-md border border-border bg-muted flex items-center justify-center font-mono text-[11px] font-bold text-foreground shrink-0">
                        {u.username.charAt(0).toUpperCase()}
                      </div>
                      <span className="font-semibold text-foreground">
                        {u.username}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-5 font-mono text-muted-foreground">
                    {u.email}
                  </td>
                  <td className="py-3.5 px-5">
                    <span className="inline-block px-2 py-0.5 rounded border border-border bg-muted/50 font-mono text-[10px] text-foreground">
                      {u.projectId?.name || "Global Production"}
                    </span>
                  </td>
                  <td className="py-3.5 px-5">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-mono text-[10px] font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Active
                    </span>
                  </td>
                  <td className="py-3.5 px-5 text-right font-mono text-muted-foreground tabular-nums">
                    {format(new Date(u.createdAt), "MMM d, yyyy")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center py-16 px-4">
          <Users className="h-8 w-8 mx-auto mb-2 text-muted-foreground/60" />
          <p className="text-xs font-semibold text-foreground">
            No matching user records found
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">
            {searchTerm
              ? "Try searching with a different term."
              : "Users will appear here once authenticated."}
          </p>
          {searchTerm && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSearchTerm("")}
              className="mt-3 text-xs font-mono border-border"
            >
              Clear Search
            </Button>
          )}
        </div>
      )}
    </CardContent>
  </Card>
);

export default DashboardUsersTab;
