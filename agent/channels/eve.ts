import { eveChannel } from "eve/channels/eve";
import { type AuthFn, localDev, vercelOidc } from "eve/channels/auth";
import { getSessionFromRequest } from "../../lib/auth/core";

const appSession: AuthFn<Request> = async (request) => {
  const session = await getSessionFromRequest(request);
  if (!session) return null;
  return {
    authenticator: "app",
    principalId: session.userId,
    principalType: "user",
    attributes: {
      userId: session.userId,
      orgId: session.orgId,
      role: session.role,
      isDemo: session.isDemo ? "true" : "false",
    },
  };
};

export default eveChannel({
  auth: [appSession, vercelOidc(), localDev()],
});