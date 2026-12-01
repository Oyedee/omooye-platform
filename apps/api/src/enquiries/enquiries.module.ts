import { Module } from '@nestjs/common';
import { CustomerService } from '../customers/customer.service.js';
import { CustomersController } from '../customers/customers.controller.js';
import { CustomersService } from '../customers/customers.service.js';
import { DataRetentionJobs } from './data-retention.jobs.js';
import { AdminEnquiriesController, PublicEnquiriesController } from './enquiries.controllers.js';
import { EnquiriesService } from './enquiries.service.js';

@Module({
  controllers: [PublicEnquiriesController, AdminEnquiriesController, CustomersController],
  providers: [CustomerService, CustomersService, EnquiriesService, DataRetentionJobs],
})
export class EnquiriesModule {}
