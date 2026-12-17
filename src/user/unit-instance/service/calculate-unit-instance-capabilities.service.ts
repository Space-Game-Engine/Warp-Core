import {Injectable} from '@nestjs/common';

import {SumCapabilitiesService} from '@warp-core/core/utils';
import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {UnitBlueprintPlayerModel} from '@warp-core/database/model/unit/unit-blueprint-player.model';
import {UnitInstanceModel} from '@warp-core/database/model/unit/unit-instance.model';
import {UnitBlueprintGlobalRepository} from '@warp-core/database/repository/unit-blueprint-global.repository';
import {UnitBlueprintPlayerRepository} from '@warp-core/database/repository/unit-blueprint-player.repository';
import {UnitInstanceRepository} from '@warp-core/database/repository/unit-instance.repository';
import {UnitInstanceCapabilities} from '@warp-core/user/unit-instance/exchange/query/types';

/**
 * Calculates effective capabilities of a unit:
 * global blueprint capabilities plus player blueprint bonuses.
 */
@Injectable()
export class CalculateUnitInstanceCapabilitiesService {
	constructor(
		private readonly sumCapabilitiesService: SumCapabilitiesService,
		private readonly unitInstanceRepository: UnitInstanceRepository,
		private readonly unitBlueprintGlobalRepository: UnitBlueprintGlobalRepository,
		private readonly unitBlueprintPlayerRepository: UnitBlueprintPlayerRepository,
	) {}

	public async forUnitInstance(
		unitInstance: UnitInstanceModel,
	): Promise<CalculatedCapabilitiesModel> {
		return this.forPlayerBlueprint((await unitInstance.getPlayerBlueprint())!);
	}

	public async forPlayerBlueprint(
		playerBlueprint: UnitBlueprintPlayerModel,
	): Promise<CalculatedCapabilitiesModel> {
		const globalBlueprint = await playerBlueprint.getGlobalBlueprint();

		return this.sumCapabilitiesService.sum([
			globalBlueprint.capabilities,
			playerBlueprint.capabilities,
		]);
	}

	/**
	 * Does not create the player blueprint. A habitat without one
	 * has no bonuses yet, so global capabilities are the effective ones.
	 */
	public async forUnit(
		habitatId: number,
		unitId: string,
	): Promise<CalculatedCapabilitiesModel> {
		const playerBlueprint =
			await this.unitBlueprintPlayerRepository.getForHabitatAndGlobalBlueprint(
				habitatId,
				unitId,
			);

		if (playerBlueprint) {
			return this.forPlayerBlueprint(playerBlueprint);
		}

		const globalBlueprint =
			await this.unitBlueprintGlobalRepository.getUnitById(unitId);

		return this.sumCapabilitiesService.sum([globalBlueprint?.capabilities]);
	}

	/**
	 * Instances of the same player blueprint share capabilities,
	 * so they are calculated once per player blueprint.
	 */
	public async forHabitat(
		habitatId: number,
	): Promise<UnitInstanceCapabilities[]> {
		const unitInstances =
			await this.unitInstanceRepository.getAllUnitInstancesForHabitat(
				habitatId,
			);
		const capabilitiesPerPlayerBlueprint = new Map<
			number,
			CalculatedCapabilitiesModel
		>();
		const unitsCapabilities: UnitInstanceCapabilities[] = [];

		for (const unitInstance of unitInstances) {
			let capabilities = capabilitiesPerPlayerBlueprint.get(
				unitInstance.unitBlueprintPlayerId,
			);

			if (!capabilities) {
				capabilities = await this.forUnitInstance(unitInstance);
				capabilitiesPerPlayerBlueprint.set(
					unitInstance.unitBlueprintPlayerId,
					capabilities,
				);
			}

			unitsCapabilities.push({unitInstance, capabilities});
		}

		return unitsCapabilities;
	}
}
