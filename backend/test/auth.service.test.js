import { describe, it } from "node:test";
import assert from "node:assert/strict";
import authService from "../src/services/auth/auth.service.js";
import sdkService from "../src/services/auth/sdk.service.js";
import Project from "../src/models/project.model.js";
import EndUser from "../src/models/endUsers.models.js";

describe("authService.handleSDKFlow", () => {
  it("rejects social providers not enabled on the project before creating or modifying EndUser", async () => {
    const origGetAuthReq = sdkService.getAuthRequest;
    const origFindProject = Project.findById;
    const origFindEndUser = EndUser.findOne;
    const origCreateEndUser = EndUser.create;

    let endUserLookedUpOrCreated = false;
    sdkService.getAuthRequest = async () => ({
      projectId: "507f1f77bcf86cd799439011",
    });
    Project.findById = async () => ({
      _id: "507f1f77bcf86cd799439011",
      name: "LocalOnlyApp",
      status: "active",
      providers: ["local"],
    });
    EndUser.findOne = async () => {
      endUserLookedUpOrCreated = true;
      return null;
    };
    EndUser.create = async () => {
      endUserLookedUpOrCreated = true;
      return null;
    };

    try {
      await assert.rejects(
        () =>
          authService.handleSDKFlow(
            { headers: {}, ip: "127.0.0.1" },
            {
              email: "alice@example.com",
              username: "alice",
              provider: "Google",
              providerId: "g-123",
            },
            "req-123",
          ),
        (err) => err?.statusCode === 403 && /not enabled/i.test(err.message),
      );
      assert.equal(endUserLookedUpOrCreated, false);
    } finally {
      sdkService.getAuthRequest = origGetAuthReq;
      Project.findById = origFindProject;
      EndUser.findOne = origFindEndUser;
      EndUser.create = origCreateEndUser;
    }
  });
});
