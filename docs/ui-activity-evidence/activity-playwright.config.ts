import base from '/workspace/rlzx-hq/packages/session-ui/playwright.components.config.ts'
export default {
 ...base,
 outputDir:'/dev/shm/rlzx-activity-test-results',
 reporter:[['line']],
 workers:1,
 use:{...base.use,video:'off',launchOptions:{executablePath:'/usr/bin/chromium',args:['--no-sandbox']}},
}
