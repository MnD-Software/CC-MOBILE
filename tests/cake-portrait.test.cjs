require("./register.cjs");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const {
  cakeSceneConfig,
  sceneHtml,
} = require("../src/features/studio/cake-scene.ts");

test("portrait lights are opt-in, preserve the design and run without a camera", () => {
  const config = cakeSceneConfig({
    flavour: "Chocolate",
    colour: "#DD5099",
    message: "Happy 30th",
  });
  const portrait = sceneHtml(config, false, true);
  const editor = sceneHtml(config);
  assert.match(editor, /STUDIO=false;var LAMP=null/);
  assert.doesNotMatch(editor, /float softbox=|float lightAmount\(/);
  assert.match(portrait, /float sideLight=/);
  assert.ok(portrait.includes("gl.uniform1f(SPRITE.u.uPitch,.42)"));
  assert.ok(portrait.includes("p.y-horizon"));
  assert.doesNotMatch(portrait, /float softbox=/);
  assert.match(editor, /float wash=/);
  assert.match(portrait, /float lightAmount\(/);
  new vm.Script(editor.split("<script>")[1].split("</script>")[0]);
  assert.match(portrait, /CAMERA_MODE=false;var STUDIO=true/);
  assert.ok(portrait.includes(JSON.stringify(config)));
  new vm.Script(portrait.split("<script>")[1].split("</script>")[0]);
});

const png = fs.readFileSync("assets/simba-chef.png");
const uri = "data:image/png;base64," + png.toString("base64");
function setup(os) {
  const calls = [];
  class File {
    constructor(folder, name) {
      this.uri = folder.path + "/" + name;
    }
    create() {}
    async write(value, options) {
      await Promise.resolve();
      this.bytes = Buffer.from(value, options.encoding);
      this.size = this.bytes.length;
      calls.push(this);
    }
    delete() {
      calls.push("deleted");
    }
  }
  class Directory {
    constructor(root, sub) {
      this.path = root + "/" + sub;
    }
    create() {}
    list() {
      return [];
    }
  }
  const modules = {
    "expo-file-system": { File, Directory, Paths: { cache: "cache" } },
    "expo-crypto": { randomUUID: () => "test" },
    "expo-sharing": {
      isAvailableAsync: async () => true,
      shareAsync: async (path, options) => calls.push({ path, ...options }),
    },
    "react-native": { Platform: { OS: os } },
  };
  const ctx = {
    exports: {},
    require: (id) => modules[id],
    document: {
      createElement: () => ({
        click() {
          calls.push(this);
        },
      }),
    },
  };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/features/studio/share-cake-portrait.ts", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    ctx,
  );
  return { calls, share: ctx.exports.shareCakePortrait };
}

for (const os of ["ios", "android", "web"]) {
  test(
    os +
      " shares only the actual PNG and leaves it available for the recipient",
    async () => {
      const { calls, share } = setup(os);
      await assert.rejects(share(""));
      await assert.rejects(share("data:text/html,<html></html>"));
      assert.equal(calls.length, 0);
      await share(uri);
      if (os === "web") {
        assert.equal(calls[0].href, uri);
        assert.match(calls[0].download, /\.png$/);
      } else {
        assert.deepEqual(calls[0].bytes, png);
        assert.equal(calls[1].path, calls[0].uri);
        assert.equal(calls[1].mimeType, "image/png");
        assert.equal(calls[1].UTI, "public.png");
        assert.equal(calls.length, 2);
      }
    },
  );
}

test("a portrait exports only on request and waits for the turn to settle", () => {
  const config = cakeSceneConfig({ flavour: "Chocolate", colour: "#904229" });
  const portrait = sceneHtml(config, false, true);
  assert.ok(!portrait.includes('"photo":"data:image/jpeg'));
  assert.ok(portrait.includes("if(STUDIO)return pipedCream"));
  assert.ok(portrait.includes('m.kind==="rosette"||m.kind==="pipe"?1:0'));
  assert.ok(portrait.includes("col=uTint*vC"));
  assert.ok(!sceneHtml(config).includes("if(uPiping>.5)"));
  assert.ok(portrait.includes("vec3 paper=mix(aqua,pink"));
  assert.ok(!sceneHtml(config).includes("vec3 paper=mix(aqua,pink"));
  assert.ok(portrait.includes("plateShadow("));
  assert.ok(portrait.includes("float gilding=smoothstep"));
  assert.ok(portrait.includes("vec3 pinkBoard=base"));
  assert.ok(portrait.includes("ink.fillStyle='#FFFFFF'"));
  assert.ok(portrait.includes("grp('stand','main'"));
  assert.ok(portrait.includes("grp('board','main'"));
  assert.ok(!sceneHtml(config).includes("float gilding=smoothstep"));
  assert.ok(!sceneHtml(config).includes('"photo":"data:image/jpeg'));
  assert.ok(portrait.includes("if(snapshotKey&&!interactive)"));
  assert.ok(!portrait.includes("cake-portrait-moving"));
  const actions = fs.readFileSync(
    "src/features/studio/DesignActions.tsx",
    "utf8",
  );
  assert.ok(actions.includes("captureRequest={captureRequest}"));
  assert.ok(!actions.includes("setImage("));
  assert.ok(actions.includes("portraitView: shot"));
  assert.ok(!actions.includes("key={shot"));
  assert.ok(!portrait.includes("480:960"));
  assert.ok(portrait.includes("if(lamp){gl.deleteTexture(lamp.tex)"));
  assert.ok(portrait.includes("cfg.portraitView==='angle'?PI/4"));
  assert.ok(portrait.includes("cfg.portraitView==='macro'?.61"));
  assert.ok(actions.includes("shareCakePortrait(image)"));
  assert.ok(actions.includes("/loyalty?gifts=send"));
  assert.ok(!actions.includes("<Image"));
});

test("portrait lighting stays fixed on touch, rotation and release", () => {
  const {
    portraitLighting,
  } = require("../src/features/studio/portrait-lighting.ts");
  const portrait = sceneHtml(
    cakeSceneConfig({ flavour: "Chocolate" }),
    false,
    true,
  );
  assert.doesNotMatch(portrait, /uInteractive/);
  assert.doesNotMatch(portraitLighting.surface, /gl_FragCoord/);
  assert.match(portraitLighting.surface, /float soft=lightAmount\(n\);/);
  assert.match(portrait, /if\(lamp\)return;/);
  assert.match(portrait, /if\(snapshotKey&&!interactive\)/);
});

test("cut and served slices use the same catalogue-specific bands", () => {
  const bands = (flavour, served = false) =>
    cakeSceneConfig({ flavour, slice: true, served, colour: "#FF84AE" })
      .interior;
  for (const flavour of [
    "Black Forest",
    "Red Velvet Supreme",
    "Lemon Berry",
    "Strawberry Gateau",
    "Checkerboard Cake",
    "BlueBerry Velvet",
    "Milky Caramel",
    "Marble Cake",
    "Tres Leches",
    "Rainbow Magic Soothe",
    "Tiramisu",
    "Chocolate Orange Seville",
    "Dubai Chocolate Cake",
  ]) {
    const recipe = bands(flavour);
    assert.deepEqual(recipe, bands(flavour, true));
    assert.ok(
      recipe.every(
        ([weight, colour]) => weight > 0 && /^#[0-9A-F]{6}$/i.test(colour),
      ),
    );
  }
  assert.equal(bands("Vanilla Pound Cake").length, 1);
  assert.equal(bands("Tres Leches").length, 1);
  assert.equal(bands("Red Velvet").length, 1);
  assert.equal(bands("Red Velvet Supreme").length, 5);
  assert.equal(
    bands("Rainbow Magic Soothe").filter((b) => b[2] === 1).length,
    5,
  );
  assert.deepEqual(
    bands("Checkerboard Cake").map((b) => b[2]),
    [3, 4, 3, 4],
  );
  assert.equal(bands("Marble Cake")[0][2], 2);
  assert.notDeepEqual(
    bands("Chocolate Orange"),
    bands("Chocolate Orange Seville"),
  );
  assert.notDeepEqual(bands("White Forest"), bands("Black Forest"));
  assert.equal(bands("Unknown cake").length, 1);
});

test("portrait keeps the slice for cutting and serving, hiding it only for a macro cutaway", () => {
  const config = cakeSceneConfig({
    flavour: "Red Velvet Supreme",
    slice: true,
  });
  for (const studio of [false, true]) {
    const source = sceneHtml(config, false, studio);
    new vm.Script(source.split("<script>")[1].split("</script>")[0]);
    assert.ok(source.includes("vCake=aP"));
    const ctx = {
      STUDIO: studio,
      cur: { portraitView: "slice", served: false },
    };
    vm.runInNewContext(
      source.slice(
        source.indexOf("function showWedge()"),
        source.indexOf("function plateRadius()"),
      ),
      ctx,
    );
    assert.equal(ctx.showWedge(), true);
    ctx.cur.served = true;
    assert.equal(ctx.showWedge(), true);
    ctx.cur.portraitView = "macro";
    ctx.cur.served = false;
    assert.equal(ctx.showWedge(), !studio);
    assert.ok(source.includes("m.piece==='slice'&&!showWedge()"));
    assert.ok(source.includes("turning||settlingSlice"));

    assert.ok(source.includes("cutSurface("));
  }
});
