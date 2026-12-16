-- Migration: Expand custom_elements.color to TEXT to support JSON gradient & drop shadow configs
ALTER TABLE public.custom_elements ALTER COLUMN color TYPE text;
