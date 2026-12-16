import {Injectable} from '@nestjs/common';

import {AuthorizedHabitatModel} from '@warp-core/auth';
import {UnitInstanceModel} from '@warp-core/database/model/unit/unit-instance.model';
import {UnitInstanceRepository} from '@warp-core/database/repository/unit-instance.repository';
import {CalculateUnitInstanceCapabilitiesService} from '@warp-core/user/unit-instance/service/calculate-unit-instance-capabilities.service';
import {UnitBlueprintPlayerService} from '@warp-core/user/unit-instance/service/unit-blueprint-player.service';

@Injectable()
export class UnitInstanceService {
	constructor(
		private readonly unitInstanceRepository: UnitInstanceRepository,
		private readonly unitBlueprintPlayerService: UnitBlueprintPlayerService,
		private readonly calculateCapabilitiesService: CalculateUnitInstanceCapabilitiesService,
		private readonly habitatModel: AuthorizedHabitatModel,
	) {}

	public getAllForCurrentHabitat(): Promise<UnitInstanceModel[]> {
		return this.unitInstanceRepository.getAllUnitInstancesForHabitat(
			this.habitatModel.id,
		);
	}

	/**
	 * Creates provided amount of separate unit instances.
	 * Gets or creates the player blueprint of the unit first,
	 * so it exists after the first unit is created.
	 * Current HP of every new unit is set to its calculated max HP.
	 */
	public async createUnitInstances(
		habitatId: number,
		unitId: string,
		amount: number,
	): Promise<UnitInstanceModel[]> {
		const playerBlueprint =
			await this.unitBlueprintPlayerService.getOrCreateForHabitat(
				habitatId,
				unitId,
			);

		const capabilities =
			await this.calculateCapabilitiesService.forPlayerBlueprint(
				playerBlueprint,
			);

		const unitInstances = Array.from({length: amount}, () =>
			this.unitInstanceRepository.create({
				habitatId: habitatId,
				unitBlueprintPlayerId: playerBlueprint.id,
				currentHP: capabilities.baseCapability?.maxHP ?? null,
			}),
		);

		return this.unitInstanceRepository.save(unitInstances);
	}
}
