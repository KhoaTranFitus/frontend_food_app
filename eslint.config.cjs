const js = require('@eslint/js');
const react = require('eslint-plugin-react');
const globals = require('globals');
module.exports = [
  {ignores:['dist/**','coverage/**','.expo/**','.phase2/**']},
  {
    files: ['utils/routePlan.js','__tests__/*.js','scripts/*.cjs','DemoApp.jsx',
      'scripts/phone/*.{js,cjs}','screens/SearchScreen.jsx','components/HomeHeader.jsx',
      'services/{apiConfig,demoClient,reliability,street}.js','services/flaskApi.jsx','context/AuthContext.js',
      'components/RoutePlannerModal.jsx','screens/{MapScreen,ChatBotScreen}.jsx'],
    plugins:{react,'react-hooks':require('eslint-plugin-react-hooks')},
    languageOptions:{
      parserOptions:{ecmaFeatures:{jsx:true}},
      globals:{...globals.node,...globals.browser,...globals.jest,__DEV__:'readonly'}
    },
    rules:{...js.configs.recommended.rules,'react-hooks/rules-of-hooks':'error','react-hooks/exhaustive-deps':'warn','react/jsx-no-undef':'error',
      'react/jsx-uses-vars':'error','react/jsx-uses-react':'error',
      'no-unused-vars':['warn',{args:'none',caughtErrors:'none'}]}
  }
];
