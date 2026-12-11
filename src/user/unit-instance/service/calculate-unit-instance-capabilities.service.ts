import {Injectable} from '@nestjs/common';

import {SumCapabilitiesService} from '@warp-core/core/utils';
import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {UnitInstanceModel} from '@warp-core/database/model/unit/unit-instance.model';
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
	) {}

	public async forUnitInstance(
		unitInstance: UnitInstanceModel,
	): Promise<CalculatedCapabilitiesModel> {
		const playerBlueprint = (await unitInstance.getPlayerBlueprint())!;
		const globalBlueprint = await playerBlueprint.getGlobalBlueprint();

		return this.sumCapabilitiesService.sum([
			globalBlueprint.capabilities,
			playerBlueprint.capabilities,
		]);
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
