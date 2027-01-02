import React from "react";
import DocsCodeBlock from "../DocsCodeBlock";

const Frameworks = () => {
  return (
    <article className="space-y-8 text-foreground font-sans">
      <div className="border-b border-border pb-4 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Framework Integration Patterns
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
          Common patterns for wiring AuthSphere into React SPAs, Next.js apps,
          and backend API middleware.
        </p>
      </div>

      <div className="space-y-8">
        {/* React Hook Pattern */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            React SPA: Protected Route
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Create a route guard component to protect authenticated routes:
          </p>
          <DocsCodeBlock
            id="react-protected-route"
            code={`import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import AuthSphere from '@authsphere/sdk';

export const ProtectedRoute = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    // Check if valid token exists in storage
    const authed = AuthSphere.isAuthenticated();
    setAuthenticated(authed);
    setLoading(false);
  }, []);

  if (loading) return <div>Checking session...</div>;
  if (!authenticated) return <Navigate to="/login" replace />;

  return children;
};`}
            language="javascript"
          />
        </section>

        {/* Backend Middleware */}
        <section className="space-y-3">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Node / Express: JWT Verification Middleware
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            AuthSphere access tokens are standard HMAC-SHA256 (HS256) JWTs. Your
            backend can verify incoming{" "}
            <code>Authorization: Bearer &lt;token&gt;</code> headers with{" "}
            <code>jsonwebtoken</code>:
          </p>
          <DocsCodeBlock
            id="node-express-middleware"
            code={`import jwt from 'jsonwebtoken';

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
    });

    req.user = payload; // Contains sub (userId), email, username, and projectId
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}`}
            language="javascript"
          />
        </section>

        {/* Next.js Note */}
        <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-1 text-xs">
          <span className="font-semibold text-foreground">
            Next.js Server Components &amp; Cookies
          </span>
          <p className="text-muted-foreground leading-relaxed text-xs">
            For Next.js App Router applications, set{" "}
            <code>storageType: 'cookie'</code> in your client configuration so
            access and refresh tokens are sent along with server-rendered
            document requests.
          </p>
        </div>
      </div>
    </article>
  );
};

export default Frameworks;
