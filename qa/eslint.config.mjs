import js from '@eslint/js'
import globals from 'globals'
export default [
 {ignores:['**/node_modules/**','public/three.*.js','private/**','test-data/**']},
 js.configs.recommended,
 {files:['public/*.js'],languageOptions:{globals:globals.browser}},
 {files:['**/*.mjs'],languageOptions:{globals:globals.node}}
]
