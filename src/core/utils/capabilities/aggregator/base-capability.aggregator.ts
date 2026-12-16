import {Injectable} from '@nestjs/common';

import {CapabilityAggregatorInterface} from '@warp-core/core/utils/capabilities/capability-aggregator.interface';
import {
	CalculatedBaseCapabilityModel,
	CalculatedCapabilitiesModel,
} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {CapabilitiesModel} from '@warp-core/database/model/capability/capabilities.model';

type BaseState = {baseCapability: {maxHP: number} | null};

/**
 * Max HP from all sources is summed.
 */
@Injectable()
export class BaseCapabilityAggregator extends CapabilityAggregatorInterface<BaseState> {
	public createState(): BaseState {
		return {baseCapability: null};
	}

	public async addSource(
		state: BaseState,
		source: CapabilitiesModel,
	): Promise<void> {
		const baseCapability = await source.baseCapability;
		if (!baseCapability) {
			return;
		}

		state.baseCapability = {
			maxHP: (state.baseCapability?.maxHP ?? 0) + (baseCapability.maxHP ?? 0),
		};
	}

	public applyToResult(
		state: BaseState,
		result: CalculatedCapabilitiesModel,
	): void {
		if (!state.baseCapability) {
			return;
		}

		const baseCapability = new CalculatedBaseCapabilityModel();
		baseCapability.maxHP = state.baseCapability.maxHP;
		result.baseCapability = baseCapability;
	}
}
