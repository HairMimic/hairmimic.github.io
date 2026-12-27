import { resolve, dirname } from "path"
import { fileURLToPath } from "url"
import path from "path"
import { defineConfig } from "vite"

const __dirname = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
	root: "",
	publicDir: "public",
	base: "/",
	server: {
		open: true,
	},
	resolve: {
		// `three` and its addons resolve to the engine in src/, so src/hair also runs on the npm package. Order matters.
		alias: [
			{ find: "@", replacement: path.resolve(__dirname, "src") },
			{ find: "three/addons/libs/lil-gui.module.min.js", replacement: path.resolve(__dirname, "src/gui/GUI.js") },
			{ find: /^three\/addons\//, replacement: path.resolve(__dirname, "src/jsm") + "/" },
			{ find: /^three$/, replacement: path.resolve(__dirname, "src/three.module.js") },
		],
	},
	// optimizeDeps: {
	// 	// 	// exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
	// 	esbuildOptions: {
	// 		supported: {
	// 			"top-level-await": true,
	// 		},
	// 	},
	// },
	build: {
		outDir: "dist",
		emptyOutDir: true,
		rollupOptions: {
			input: {
				main: resolve(__dirname, "index.html"),
				mimic: resolve(__dirname, "mimic.html"),
			},
		},
		assetsDir: "assets",
		// target: ['esnext']
	},
	optimizeDeps: {
		exclude: [],
	},
	assetsInclude: ["**/*.wasm", "**/*.ktx2", "**/*.glb", "**/*.gltf", "**/*.png"],
})
