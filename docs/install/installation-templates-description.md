# Description of installation files

The `install` folder contains template files that define the schema for installation data. These are simple YAML files, with keys representing structured entities from the project.

These files are required at the start, and their content is stored in the database.

To use them, copy the template files into the same directory. The template YAMLs are fully functional and provide a clear example of how the game engine operates.

## Resources

This file contains all possible resources that buildings can produce within the game. The structure of a single entry is as follows:

```yaml
  - id: string id of the resource
    name: Name of the resource
    type: enum
```

Example:

```yaml
  - id: wood
    name: Spruce wood
    type: construction
```

### Keys description
 * `id` _[string]_ must be unique across all resources. It is referenced later in the building template.
 * `name` _[string]_ a descriptive name. It does not need to be unique.
 * `type` _[enum]_ must match one of the following values:
   * `construction` resources used for build buildings, such as steel or wood.
   * `energy` resources used to power buildings and unlock technology, such as coal or electrical units.
   * `technology item` physical items used to build buildings or develop research nodes, such as circuit boards or gears.

## Buildings

This file defines the global building blueprints that can be constructed. It also describes all building levels, including their requirements and capabilities. See [Blueprints](../blueprints.md) for how global blueprints, player blueprints and building zones work together. The structure of a single entry is as follows:

```yaml
  - role: enum
    name: Name of the building
    id: string id of the building
    buildingDetailsAtCertainLevel: #[array]
      - details:
          level: number
          timeToUpdateInSeconds: time
          requirements: #[optional array, if apply]
            - resourceId: string id of the resource
              cost: number
        capabilities: #[optional, if apply]
          production: #[optional array]
            - resourceId: string id of the resource
              amount: number
              interval: number of seconds
          storage: #[optional array]
            - storageType: enum
              resourceType: enum #[optional, based on storageType - see keys description]
              resourceId: string #[optional, based on storageType - see keys description]
              amount: number
```

Example (warehouse):

```yaml
  - role: warehouse
    name: Warehouse
    id: warehouse
    buildingDetailsAtCertainLevel:
      - details:
          level: 1
          timeToUpdateInSeconds: 10
        capabilities:
          storage:
            - storageType: by_resource_type
              resourceType: construction
              amount: 100
      - details:
          level: 2
          timeToUpdateInSeconds: 30
          requirements:
            - resourceId: wood
              cost: 20
        capabilities:
          storage:
            - storageType: by_resource_type
              resourceType: construction
              amount: 200
```

Example (mine):

```yaml
  - role: resource
    name: Coal Mine
    id: coal_mine
    buildingDetailsAtCertainLevel:
      - details:
          level: 1
          timeToUpdateInSeconds: 1000
          requirements:
            - resourceId: wood
              cost: 20
        capabilities:
          production:
            - resourceId: coal
              amount: 1
              interval: 1
      - details:
          level: 2
          timeToUpdateInSeconds: 3000
          requirements:
            - resourceId: wood
              cost: 100
        capabilities:
          production:
            - resourceId: coal
              amount: 3
              interval: 1
```

### Keys description
* `id` _[string]_ must be unique across all buildings.
* `name` _[string]_ a descriptive name. It does not need to be unique.
* `role` _[enum]_ defines the type of the building. Must match one of the following values:
  * `resource` produces one or more types of resources, such as a mine or mill.
  * `technology` enables technological development, such as a research centre or university.
  * `unit` recruits units for the army, such as a barracks or shipyard.
  * `warehouse` stores resources according to their type.
* `buildingDetailsAtCertainLevel` _[array]_ defines the behaviour of a building at a specific level, including requirements and capabilities. It cannot be empty. Based on this data, buildings can be built and upgraded.
  * `details.level` _[number]_ the level corresponding to this entry, starting from 1.
  * `details.timeToUpdateInSeconds` _[number]_ the time in seconds required to build or upgrade the building to that level.
  * `details.requirements` _[array] (optional)_ rules that define what is needed to upgrade a building. A level can have multiple requirements. If empty, no requirements are needed to upgrade to that level.
    * `resourceId` _[string]_ and `cost` _[number]_ the resource and the amount consumed when the level is queued.
    * `researchNodeId` _[string]_ and `researchNodeLevel` _[number]_ a research node that must already be **developed** to at least that level.
    * `buildingId` _[string]_ and `buildingLevel` _[number]_ a building that must already be **built** (not only queued) in the habitat to at least that level.
  * `capabilities` _[object] (optional)_ what the building does on that level. Capabilities of the level are summed with the player blueprint bonuses of the habitat. If empty, the level does nothing on its own.
    * `production` _[array] (optional)_ resources produced by the building. Each entry is a resource flow.
      * `resourceId` _[string]_ the `id` of the resource being produced.
      * `amount` _[number]_ the amount produced in every interval; decimal values are allowed.
      * `interval` _[number]_ the production interval in seconds. `amount: 3, interval: 2` produces 1.5 units per second.
    * `storage` _[array] (optional)_ resources the building can store. Each entry specifies a resource type or id and the amount stored.
      * `storageType` _[enum]_ must match one of the following:
        * `any` any type of resource can be stored. Acts as a wildcard.
        * `by_resource_type` stores all resources of a single type, such as `construction`, `energy`, or `technology item`.
        * `by_resource_id` stores only a single resource identified by its `id`.
      * `resourceId` _[string] (optional)_ the id of the stored resource. Required if `storageType` is `by_resource_id`.
      * `resourceType` _[string] (optional)_ the type of resource from the resource enum. Required if `storageType` is `by_resource_type`.
      * `amount` _[number]_ the quantity of resources stored.

## Units

Unit definitions (global unit blueprints) live in a file with the `units` key. See `install/units.template.yaml`. The key is optional: if it is missing, no units are installed. Query them with `unit_getAll` and `unit_get(id)`.

```yaml
units:
  - id: string id of the unit
    name: Name of the unit
    kind: enum
    tags: [array of strings, optional]
    timeToBuildInSeconds: time
    requirements: #[optional array, same as in buildings]
      - resourceId: string id of the resource
        cost: number
    capabilities: #[optional]
      production: #[optional array, same as in buildings]
      storage: #[optional array, same as in buildings, with extra carriesUnits]
      baseCapability: #[optional]
        maxHP: number #[optional]
      movement: #[optional array]
        - layer: string
          speed: number
      attack: #[optional array, one entry per target]
        - targetType: enum
          targetValue: string
          damage: number
          cooldown: number of seconds
      defense: #[optional]
        armor: number
      construction: #[optional]
        buildableUnits: #[array]
          - unitBlueprintId: string id of the unit
      healing: #[optional array, one entry per target]
        - targetType: enum
          targetValue: string
          amount: number
          interval: number of seconds
      detection: #[optional]
        sightRange: number
        detectsStealth: boolean
      stealth: #[optional]
        level: number
```

### Keys description
* `id` _[string]_ must be unique across all units.
* `name` _[string]_ a descriptive name.
* `kind` _[enum]_ `mobile` or `stationary`.
* `tags` _[array] (optional)_ labels defined by the game designer that connect many units (used e.g. as a `healing` target).
* `timeToBuildInSeconds` _[number]_ the time in seconds required to build a **single** unit. Units are not upgraded, so there are no levels.
* `requirements` _[array] (optional)_ what is needed to build a single unit, with the same rules as for buildings.
* `capabilities` what the unit does. Global capabilities are the default for the world; player blueprints will extend them later.
  * `production` and `storage` work like in buildings. Every built unit adds its `storage` to the habitat's warehouse. `storage.carriesUnits` (default `0`) is how many units fit in that storage.
  * `movement` one entry per movement `layer` (`land`, `water`, `air`, `space`...) with its `speed`.
  * `attack` and `healing` have one entry per target. The target is described by `targetType` and `targetValue`: `unit` (id of a unit), `tag` (a unit tag) or `movement_layer` (id of a movement layer). To use the same values for many targets, repeat the entry.
  * `baseCapability`, `defense`, `construction`, `detection` and `stealth` are single objects as shown above.
  * `construction.buildableUnits` lists the ids of units that can be built; it cannot be empty.

## Research nodes

Research nodes are defined in a file with the `researchNodes` key. See `install/research-nodes.template.yaml`. The key is optional: if it is missing, no research nodes are installed.

```yaml
researchNodes:
  - id: advanced_metallurgy
    name: Advanced metallurgy
    researchNodeDetailsAtCertainLevel:
      - details:
          level: 1
          timeToUpdateInSeconds: 300
          requirements:
            - resourceId: wood
              cost: 50
            - researchNodeId: basic_metallurgy
              researchNodeLevel: 2
            - buildingId: university
              buildingLevel: 1
```

### Keys description
* `id` _[string]_ must be unique across all research nodes.
* `name` _[string]_ a descriptive name. It does not need to be unique.
* `researchNodeDetailsAtCertainLevel` _[array]_ defines each level of the research node. It cannot be empty.
  * `details.level` _[number]_ the level corresponding to this entry, starting from 1.
  * `details.timeToUpdateInSeconds` _[number]_ the time in seconds required to develop that level.
  * `details.requirements` _[array] (optional)_ what is needed to develop that level. Each entry is a resource cost, a required research node or a required building:
    * `resourceId` _[string]_ and `cost` _[number]_ the resource and the amount consumed when the level is queued.
    * `researchNodeId` _[string]_ and `researchNodeLevel` _[number]_ a research node that must already be **developed** (not only queued) to at least that level.
    * `buildingId` _[string]_ and `buildingLevel` _[number]_ a building that must already be **built** (not only queued) in the habitat to at least that level. Any building zone with that building counts.
