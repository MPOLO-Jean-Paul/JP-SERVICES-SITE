import { PutObjectCommand } from "@aws-sdk/client-s3";
import { afterEach, expect, test, vi } from "vitest";

const { send, storage } = vi.hoisted(() => ({
  send: vi.fn(),
  storage: {
    STORAGE_DRIVER: "s3",
    S3_ENDPOINT: "https://fixture.r2.cloudflarestorage.com",
    S3_REGION: "auto",
    S3_ACCESS_KEY_ID: "fictif",
    S3_SECRET_ACCESS_KEY: "fictif",
    S3_BUCKET: "recette-public",
    CAMPAIGN_PRIVATE_BUCKET: "recette-prive",
  },
}));

vi.mock("@/env", () => ({ env: storage }));
vi.mock("@aws-sdk/client-s3", async (importOriginal) => ({
  ...await importOriginal<typeof import("@aws-sdk/client-s3")>(),
  S3Client: class { send = send; },
}));

import { readUpload, storeCampaignImage, storeUpload } from "@/server/storage";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgyNvyHwADtgIivj2ESQAAAABJRU5ErkJggg==", "base64");

afterEach(() => {
  storage.CAMPAIGN_PRIVATE_BUCKET = "recette-prive";
  send.mockReset();
});

test("les campagnes et les portraits utilisent des compartiments et caches distincts", async () => {
  const file = new File([png], "synthetique.png", { type: "image/png" });
  const privateKey = await storeCampaignImage(file);
  const publicKey = await storeUpload(file, "image", "equipe");
  const objects = send.mock.calls.map(([command]) => (command as PutObjectCommand).input);

  expect(privateKey).toMatch(/^private\/campaigns\//);
  expect(objects[0]).toMatchObject({ Bucket: "recette-prive", Key: privateKey, CacheControl: "private, no-store" });
  expect(objects[1]).toMatchObject({ Bucket: "recette-public", Key: publicKey, CacheControl: "public, max-age=31536000, immutable" });
  expect(await readUpload(privateKey)).toBeNull();
  expect(send).toHaveBeenCalledTimes(2);
});

test("un compartiment public configuré par erreur ne reçoit pas le visuel privé", async () => {
  storage.CAMPAIGN_PRIVATE_BUCKET = storage.S3_BUCKET;
  await expect(storeCampaignImage(new File([png], "synthetique.png"))).rejects.toThrow("compartiment privé distinct");
  expect(send).not.toHaveBeenCalled();
});
