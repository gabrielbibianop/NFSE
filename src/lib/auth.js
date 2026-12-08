import NextAuth from 'next-auth';

const issuer = (process.env.GOVBR_ISSUER || 'https://sso.acesso.gov.br').replace(/\/$/, '');
export const authOptions = {
  providers: process.env.GOVBR_CLIENT_ID && process.env.GOVBR_CLIENT_SECRET ? [{
    id: 'govbr', name: 'gov.br', type: 'oauth',
    authorization: { url: `${issuer}/authorize`, params: { scope: 'openid email profile govbr_empresa' } },
    token: `${issuer}/token`, userinfo: `${issuer}/userinfo`, jwks_endpoint: `${issuer}/jwk`,
    issuer: `${issuer}/`, idToken: true,
    clientId: process.env.GOVBR_CLIENT_ID, clientSecret: process.env.GOVBR_CLIENT_SECRET,
    checks: ['pkce', 'state', 'nonce'],
    profile(profile) { return { id: String(profile.sub), name: profile.name || profile.social_name || 'Usuário gov.br', email: profile.email || null }; }
  }] : [],
  session: { strategy: 'jwt', maxAge: 60 * 60 * 8 },
  pages: { signIn: '/' },
  callbacks: { async jwt({ token, profile }) { if (profile?.sub) token.govSub = String(profile.sub); return token; }, async session({ session, token }) { session.user.govSub = token.govSub; return session; } }
};
export const handler = NextAuth(authOptions);
