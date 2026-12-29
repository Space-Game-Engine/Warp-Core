<h1 align="center">
    <img src="../img/install.svg" width=200 />
    <br>
    Installation instructions
</h1>

## Technical Requirements

Before installing your own Warp Core instance, you must install [Node.js](https://nodejs.org/en/download) in any version you want. You can check your current Node.js version by using the following command:

```sh
npm -v
```

## Install required packages

For the first step, clone the existing repository:

```sh
git clone https://github.com/Space-Game-Engine/Warp-Core.git
```

When the cloning process is complete, go to the `Warp Core` folder and install the required packages:

```sh
npm install
```

The full development install includes `sqlite3` for local development and tests. If you use Warp Core as a dependency, install the [TypeORM driver](https://typeorm.io/#installation) for your database in your application. For the default SQLite configuration, run `npm install sqlite3`.

When deploying a build from this repository, npm can retain `sqlite3` as an optional peer of TypeORM even with `--omit=dev`. Use `npm ci --omit=dev --omit=optional` to omit both development and optional packages. Make sure your application provides the driver for its configured database.

## Prepare local instance environment variables

Go to the `config` folder, copy the `localhost.yaml.dist` file, and save it as `localhost.yaml`. Then, fill in the fields related to the database or remove them completely to use the local SQLite database. The database type can be one of the following values: mysql, mariadb, postgres, cockroachdb, sqlite, mssql, sap, spanner, oracle, mongodb, cordova, react-native, expo, or nativescript (depending on the driver you have installed).

**Important!** `localhost.yaml` file cannot be empty, `jwt` key with settings should be there anyway.

Next, go to the `install` folder, copy all `*.template.yaml` files, and save them without the `template` part. These files contain all crucial parameters that are relevant to the game experience. You can find more details on how to customize these files here: [Installation templates description](installation-templates-description.md).

## Load database and prepare for launch

In this part, we want to prepare our database and upload all configured game parameters there. `Warp Core` has a built-in tool to install all required values. In the root game folder (the same place where `package.json` is located), type the following command in the console:

```sh
npm run install-game
```

## Start game instance

Now it's time to launch your `Warp Core` instance! You can do it in three ways:

### Developer mode

In this mode, every code change triggers the application to recompile and restart.

```sh
npm run start:dev
```

### Compilation mode

In this mode, the entire project is compiled from Typescript, and a local server instance is launched.

```sh
npm run start
```

### Production mode

In this mode, the game is ready to use quickly. Everything is compiled once, and then you can just launch the ready-to-use code using node.

```sh
npm run build
npm run start:prod
```

## Check if game is loading

When everything is fine, and game have loaded correctly, you will see NestJS output in console. On the two bottom lines you will see URLs, one is for GraphQL interface, second will show you local documentation page. Go ahead and use them to check if everything loads as it should.

*And that's all!* Happy gaming 🚀 and go to [First steps](/docs/first_steps.md) to see how to authenticate and create new user.
